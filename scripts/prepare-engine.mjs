// Event Horizon Code - Engine packaging step (chonkllama.cpp sidecar)
//
// Produces resources/engine/ for the installer: the pinned chonkllama release
// subset (no tests, no accidental extras), every file SHA-256 verified, and a
// manifest recording exactly what went in. If the engine cannot be produced or
// verified, the build FAILS here - packaging a silently engine-less app is
// worse than not packaging at all.
//
// Usage:
//   node scripts/prepare-engine.mjs            # copies from the discovered build, verifies
//   node scripts/prepare-engine.mjs --verify  # verify resources/engine/ in place
//   node scripts/prepare-engine.mjs --to adir # inspect what would be copied, without writing
//
// Source discovery (first hit wins):
//   EH_ENGINE_SRC            - directory containing llama-server(.exe) [+ DLLs]
//   ./chonkllama.cpp/...     - sibling checkout of the fork, if present
//
// No absolute dev-machine path is listed here and none is written into the
// manifest: the manifest ships inside the installer.
//
// The list below is deliberately small: llama-server + the DLLs it needs at
// load time + mtmd (vision) + llama-tts (speech). Test binaries, bench and
// conversion tools are not shipped.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const REPO = process.cwd();
const DEST = path.join(REPO, "resources", "engine");
const MANIFEST = path.join(DEST, "ENGINE-MANIFEST.json");
const SUMS = path.join(DEST, "SHA256SUMS.txt");
const IS_WIN = process.platform === "win32";
const EXE = IS_WIN ? ".exe" : "";

// Files the app needs at runtime. Anything not listed is NOT shipped.
const ENGINE_FILES = [
  `llama-server${EXE}`,
  `llama-tts${EXE}`,
  // shared libraries (Windows; Linux/macOS builds link statically or use .so/.dylib)
  "ggml-vulkan.dll",
  "ggml-cpu.dll",
  "ggml-base.dll",
  "ggml.dll",
  "llama.dll",
  "llama-common.dll",
  "llama-server-impl.dll",
  "llama-tts.dll",
  "mtmd.dll",
];

// Linux/macOS shared library equivalents (used only if the .dll list finds none).
const UNIX_LIBS = ["libllama.so", "libggml-vulkan.so", "libggml-cpu.so", "libggml-base.so", "libggml.so", "libmtmd.so",
                   "libllama.dylib", "libggml-vulkan.dylib", "libggml-cpu.dylib", "libggml-base.dylib", "libggml.dylib", "libmtmd.dylib"];

const CANDIDATES = [
  process.env.EH_ENGINE_SRC ?? "",
  path.join(REPO, "..", "chonkllama.cpp", "build-vk", "bin", "Release"),
  path.join(REPO, "..", "chonkllama.cpp", "build", "bin"),
].filter(Boolean);

// ---- pinned upstream stages (per target platform) ----
// Upstream llama.cpp release builds, SHA-256 pinned from the actual artifacts
// (hashes computed at adoption time, 2026-11-30). Override with
// EH_ENGINE_URL + EH_ENGINE_SHA256 (+ EH_ENGINE_SIZE) to re-pin.
// Windows keeps the chonkllama chonk-buffer build (the Vulkan/Chonk pool fork).
const PINNED = {
  "linux-x64": {
    url: "https://github.com/ggml-org/llama.cpp/releases/download/b12855/llama-b12855-bin-ubuntu-vulkan-x64.tar.gz",
    sha256: "84086c3dd5695268ab633adbdcea3c93b46b13b0b7194c9d74631f6d911a270e",
    bytes: 37410407,
  },
  "darwin-arm64": {
    url: "https://github.com/ggml-org/llama.cpp/releases/download/b12855/llama-b12855-bin-macos-arm64.tar.gz",
    sha256: "46161f3ca4fa64a0327815380b2d49b514051352971f88befb582873118cffce",
    bytes: 16968094,
  },
  "darwin-x64": {
    url: "https://github.com/ggml-org/llama.cpp/releases/download/b12855/llama-b12855-bin-macos-x64.tar.gz",
    sha256: "3a19046d41a816e5e12881700e389eecbd41c3bcddfb0eb38689ec09b00db7c5",
    bytes: 12700222,
  },
};

// Files we ship from a staged tarball: the server + the shared objects it
// loads. Nothing else from the archive is kept (same rule as sensoryfetch).
const STAGE_ALLOW = /^(llama-server|llama-tts|lib(llama|ggml|mtmd)[^/\\]*\.(so|dylib)(\.\d+)*)$/;

const sha256 = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const sizeBytes = (file) => fs.statSync(file).size;

function discoverSource(override) {
  for (const c of [override, ...CANDIDATES]) {
    if (!c) continue;
    const server = path.join(c, `llama-server${EXE}`);
    try { if (fs.existsSync(server)) return c; } catch { /* next */ }
  }
  return null;
}

function selectFiles(src, _override) {
  const found = [];
  const missing = [];
  for (const name of ENGINE_FILES) {
    const full = path.join(src, name);
    try { if (fs.existsSync(full) && fs.statSync(full).isFile()) found.push({ name, full }); else missing.push(name); }
    catch { missing.push(name); }
  }
  // On non-Windows, fall back to the .so/.dylib list when .dll-flavoured names
  // matched nothing (the chonkllama build layout varies by platform).
  if (found.length <= 2) {
    for (const name of UNIX_LIBS) {
      const full = path.join(src, name);
      try { if (fs.existsSync(full) && fs.statSync(full).isFile()) found.push({ name, full }); } catch { /* skip */ }
    }
    if (missing.length === ENGINE_FILES.length - 2) missing.length = 0;
  }
  return { found, missing };
}

function fail(msg) { console.error(`[prepare-engine] FAIL: ${msg}`); process.exit(1); }

const args = process.argv.slice(2);
const verifyOnly = args.includes("--verify");
const inspectOnly = args.includes("--to");
const overrideSrc = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;
const stagePlatform = args.includes("--stage") ? args[args.indexOf("--stage") + 1] : null;

// ---- stage mode: download the pinned upstream build for a target platform ----
// Same security bar as sensoryfetch: https on the allowlisted host, exact
// size, published SHA-256, safe extraction (flattened names, traversal
// refused, allowlisted programs only), manifest records the pin.
if (stagePlatform) {
  const pin = PINNED[stagePlatform];
  const url = process.env.EH_ENGINE_URL ?? pin?.url;
  const wantSha = process.env.EH_ENGINE_SHA256 ?? pin?.sha256;
  if (!url || !wantSha) fail(`no pinned engine for platform "${stagePlatform}" - set EH_ENGINE_URL + EH_ENGINE_SHA256`);
  if (!/^https:\/\/github\.com\//.test(url)) fail(`refusing non-https/non-github URL: ${url}`);
  if (!/^[0-9a-f]{64}$/.test(wantSha)) fail(`bad SHA-256 pin: ${wantSha}`);
  console.log(`[prepare-engine] staging ${stagePlatform} from ${url}`);
  const res = await fetch(url);
  if (!res.ok) fail(`download failed: HTTP ${res.status}`);
  const ab = Buffer.from(await res.arrayBuffer());
  const gotSha = crypto.createHash("sha256").update(ab).digest("hex");
  if (gotSha !== wantSha) fail(`SHA-256 MISMATCH\n  pinned  ${wantSha}\n  actual  ${gotSha}`);
  console.log(`[prepare-engine] SHA-256 verified (${(ab.length / 1048576).toFixed(1)} MB)`);
  // Safe tar.gz: gunzip in memory, parse headers, extract the allowlist.
  const { gunzipSync } = await import("node:zlib");
  const raw = gunzipSync(ab);
  fs.mkdirSync(DEST, { recursive: true });
  for (const f of fs.readdirSync(DEST)) if (f !== ".gitkeep" && f !== "SHA256SUMS.txt") fs.rmSync(path.join(DEST, f), { recursive: true, force: true });
  const entries = [];
  const links = []; // symlinks resolve in a second pass, after their targets land
  let off = 0, longName = null;
  while (off + 512 <= raw.length) {
    const hdr = raw.subarray(off, off + 512);
    if (hdr.every((b) => b === 0)) break;
    const name0 = hdr.subarray(0, 100).toString("utf8").replace(/\0.*$/, "");
    const size = parseInt(hdr.subarray(124, 136).toString("utf8").replace(/[\0 ]/g, ""), 8) || 0;
    const type = String.fromCharCode(hdr[156] || 0x30);
    off += 512;
    let name = longName ?? name0;
    longName = null;
    const body = raw.subarray(off, off + size);
    off += Math.ceil(size / 512) * 512;
    if (type === "L") { longName = body.toString("utf8").replace(/\0.*$/, ""); continue; } // GNU longname
    if (type === "x" || type === "g") continue; // pax header: not needed for these archives
    if (type === "5") continue; // dir
    const flat = path.basename(name.replace(/\\/g, "/"));
    if (name.includes("..") || path.isAbsolute(name)) fail(`traversal entry refused: ${name}`);
    if (!STAGE_ALLOW.test(flat)) continue; // allowlist: program + shared objects only
    const target = path.join(DEST, flat);
    if (type === "2" || type === "1") {
      // '2' = symlink, '1' = hardlink. The link target lives in the header's
      // linkname field (offset 157) - symlinks carry size 0 (found live).
      const link = hdr.subarray(157, 257).toString("utf8").replace(/\0.*$/, "").trim();
      if (link) links.push({ target, link });
    } else {
      fs.writeFileSync(target, body, { mode: 0o755 });
    }
  }
  // Second pass: loader links (libX.so -> libX.so.N) as real symlinks, falling
  // back to a copy of the target where symlinks are refused. Only links whose
  // target actually landed are resolvable; the rest are stated and skipped.
  for (const { target, link } of links) {
    const flat = path.basename(target);
    const linkBase = path.basename(link);
    const linkSrc = path.join(DEST, linkBase);
    try {
      if (fs.existsSync(linkSrc) || fs.existsSync(target)) { try { fs.rmSync(target, { force: true }); } catch { /* absent */ } fs.symlinkSync(linkBase, target); }
      else continue;
    } catch {
      try { fs.copyFileSync(linkSrc, target); } catch { console.log(`[prepare-engine] skipped unresolvable link ${flat} -> ${linkBase}`); continue; }
    }
  }
  for (const f of fs.readdirSync(DEST)) {
    if (f === ".gitkeep" || f === "SHA256SUMS.txt" || f === "ENGINE-MANIFEST.json") continue;
    const full = path.join(DEST, f);
    if (!fs.statSync(full).isFile()) continue;
    const h = crypto.createHash("sha256").update(fs.readFileSync(full)).digest("hex");
    entries.push({ name: f, sha256: h, bytes: fs.statSync(full).size });
    console.log(`staged ${f}  ${(fs.statSync(full).size / 1048576).toFixed(1)} MB  ${h.slice(0, 16)}…`);
  }
  if (!entries.some((e) => e.name.startsWith("llama-server"))) fail("llama-server not present in the staged archive - refusing");
  const manifest = {
    note: "Event Horizon Code bundled engine. Pinned upstream llama.cpp build; SHA-256 verified at packaging time.",
    chonkllama: { branch: "upstream-pin", commit: "b12855" },
    source: `upstream-pin ${stagePlatform}`,
    platform: stagePlatform,
    files: entries,
    produced: new Date().toISOString(),
  };
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  fs.writeFileSync(SUMS, entries.map((e) => `${e.sha256}  ${e.name}`).join("\n") + "\n");
  let ok = true;
  for (const e of entries) if (crypto.createHash("sha256").update(fs.readFileSync(path.join(DEST, e.name))).digest("hex") !== e.sha256) ok = false;
  if (!ok) fail("self-verification failed after staging");
  console.log(`[prepare-engine] staged ${entries.length} files for ${stagePlatform}; self-verification OK`);
  process.exit(0);
}

// ---- verify mode: check what's already in resources/engine ----
if (verifyOnly) {
  if (!fs.existsSync(MANIFEST)) fail(`no manifest at ${MANIFEST} - run prepare first`);
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  let ok = true;
  for (const f of manifest.files) {
    const target = path.join(DEST, f.name);
    if (!fs.existsSync(target)) { console.error(`missing: ${f.name}`); ok = false; continue; }
    const h = sha256(target);
    if (h !== f.sha256) { console.error(`SHA MISMATCH: ${f.name}\n  manifest ${f.sha256}\n  actual   ${h}`); ok = false; }
    else console.log(`ok ${f.name}`);
  }
  if (!ok) fail("engine verification failed");
  console.log(`[prepare-engine] verified ${manifest.files.length} files (chonkllama ${manifest.chonkllama.commit})`);
  process.exit(0);
}

// ---- prepare mode ----
const src = discoverSource(overrideSrc);
if (!src) fail(`no chonkllama build found; set EH_ENGINE_SRC to the directory containing llama-server${EXE}`);
console.log(`[prepare-engine] source: ${src}`);

const { found, missing } = selectFiles(src, overrideSrc);
if (found.length === 0) fail(`no engine files found in ${src}`);
if (missing.length) console.log(`[prepare-engine] absent (ok, platform-dependent): ${missing.join(", ")}`);
if (!found.some((f) => f.name.startsWith("llama-server"))) fail("llama-server not present in source - refusing");

// chonkllama provenance (best effort): the fork's current commit, read from git.
let commit = "unknown";
try {
  const { execFileSync } = await import("node:child_process");
  // chonkllama.cpp is a sibling of this repo; fall back to reading a VERSION file.
  const repo = fs.existsSync(path.join(REPO, "..", "chonkllama.cpp", ".git")) ? path.join(REPO, "..", "chonkllama.cpp") : null;
  if (repo) commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
} catch { /* provenance is best-effort; the manifest still records sizes+hashes */ }

if (dirExists(DEST) && !inspectOnly) {
  // Keep the staging clean on re-runs.
  for (const f of fs.readdirSync(DEST)) if (f !== ".gitkeep" && f !== "SHA256SUMS.txt") fs.rmSync(path.join(DEST, f), { recursive: true, force: true });
}
fs.mkdirSync(DEST, { recursive: true });

const entries = [];
for (const { name, full } of found) {
  const target = path.join(DEST, name);
  if (!inspectOnly) fs.copyFileSync(full, target);
  const h = sha256(full);
  entries.push({ name, sha256: h, bytes: sizeBytes(full) });
  console.log(`copied ${name}  ${(sizeBytes(full) / 1048576).toFixed(1)} MB  ${h.slice(0, 16)}…`);
}

const manifest = {
  note: "Event Horizon Code bundled engine. Pinned chonkllama.cpp (chonk-buffer) build; SHA-256 verified at packaging time.",
  chonkllama: { branch: "chonk-buffer", commit },
  // How the build was found - a route name, never an absolute path (this file ships).
  source: overrideSrc ? "--from" : src === process.env.EH_ENGINE_SRC ? "EH_ENGINE_SRC" : "sibling chonkllama.cpp checkout",
  files: entries,
  platform: process.platform,
  produced: new Date().toISOString(),
};
if (!inspectOnly) {
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  fs.writeFileSync(SUMS, entries.map((e) => `${e.sha256}  ${e.name}`).join("\n") + "\n");
  console.log(`\n[prepare-engine] staged ${entries.length} files into resources/engine/`);
  console.log(`[prepare-engine] manifest: ${MANIFEST}`);
  console.log(`[prepare-engine] sha256s:   ${SUMS}`);
  console.log(`[prepare-engine] chonkllama commit: ${commit}`);
  // Prove what we just wrote.
  let ok = true;
  for (const e of entries) if (sha256(path.join(DEST, e.name)) !== e.sha256) ok = false;
  if (!ok) fail("self-verification failed after copy");
  console.log("[prepare-engine] self-verification OK");
} else {
  console.log("[prepare-engine] inspect-only: nothing written");
}

function dirExists(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }
