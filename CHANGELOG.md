# Changelog

All notable changes to Event Horizon Code. Newest first.
Format: Keep a Changelog; semver. Negative results are recorded, not hidden.

## [Unreleased]

### Engine staging for Linux/macOS + Plan mode + Conference Room (2026-12-01, Strix session)

- **Engine staging:** `prepare-engine.mjs --stage linux-x64|darwin-arm64|darwin-x64` downloads a SHA-256-pinned upstream llama.cpp build for the target platform and extracts only the server (and `llama-tts`) plus the shared objects it loads — safe tar.gz reader (flattened names, traversal refused, loader symlinks restored; hardlink chains handled). Verified live on Linux (38 files; `llama-server --version` runs from the staging dir) and structurally for darwin; Windows keeps the chonkllama chonk-buffer build. `docs/RELEASE.md` documents it.
- **Plan mode:** `/plan` in the composer or `params.plan` — the toolset is filtered to read-only + research tools (mutating tools are not advertised, so no approval grant can reach them) and the system prompt requires a written plan as the final answer. `docs/PLAN-MODE.md`.
- **Conference Room:** `src/server/conference.ts` — an operator-convened round table: 1-6 seats across the engine/Ollama/BYOK lanes, blind opening positions (anti-anchoring), bounded challenge rounds, a chair-written brief (the chair records, never decides), one model call in flight at a time, full transcript + brief logged to `~/.eventhorizon/conference/`. `POST /api/conference/convene`, list + read routes, and a Conference panel in the workbench. `docs/CONFERENCE-ROOM.md`.
- **Worklist:** `docs/WORKLIST.md` compiles the active items (Ferret P0-P4, macOS keyring proof, sensor-bus polish, Mission Control lane).
- **Fixed:** two typecheck errors in the new code (a `planMode` used before declaration; a missing `participants` field in the panel's record type). Typecheck exit=0.
- **BYOK on this machine:** four provider keys migrated from another tool and sealed via the desktop keychain (operator-local; nothing in the repo).

### Linux hardware pass (2026-11-30, `docs/LINUX-AUDIT.md` Addendum 2)
- **Fixed: piper text-to-speech hung when spawned from the app's working directory.** The rhasspy tarball resolves `espeak-ng-data` relative to the working directory, so piper now runs from its own directory (`src/server/tts.ts`). A speak-then-transcribe round trip is proven on Linux.
- **Verified on native Wayland with Electron 45.5.0:** the full suite (25 stages, 788 checks) is green; an upstream llama.cpp Vulkan build is wired as the engine; the vision lane described a real capture of the Ferret's RGB interface in 6.8 s; the stdio sidecar was exercised live (credential scrub confirmed from inside the sidecar, `DELETE` left no orphans); whisper.cpp and piper were installed and round-tripped; four agentic prompts ran on the engine lane with durable run records.
- **Recorded, not changed:** on the reasoning model used there, `think:low` truncates answers because the budget goes to reasoning; medium is the practical floor.
- **Creality CR-Scan Ferret:** its depth and IR interfaces enumerate on stock Linux (10-bit Greyscale depth, 8-bit IR, MJPEG colour at 1280x800, 15 fps). Frames were not consumed on that pass. Raw-ioctl survey and capture fixtures added under `scripts/fixtures/`.

### Config hygiene
- **Rule added to `AGENTS.md`:** the shared `.harness/config.json` carries machine *paths* (existence-checked, inert where absent) and never *behavior*. A behavioral `tts.adapter` override that leaked from one machine into the shared file broke CI's platform-default assertion; the key is removed, and an absent adapter means `auto`.

## [0.0.5b] - 2026-11-28 - Electron 45, stdio sidecar sources, vision robustness

A re-release inside `0.0.5` (`package.json` stays `0.0.5`). No breaking change. Code is identical to the tree that passed the full suite at `32ea8f5`: **25 stages, 772 checks + 14 smoke, ALL PASS**; CI re-runs the full suite on the tag.

### Electron 42 -> 45.5.0 (security: 42 reached end of life 2026-10-20)
- Exact pin; Chromium 156; Node 24; native `better-sqlite3` + `node-pty` rebuilt clean; no app-code change. `display-capture` (screen capture) is now refused explicitly on every window — it was refused only by accident before. macOS needs 13 or later. `docs/UPGRADE-ELECTRON.md`. npm 11 `allow-scripts` is recorded for dev installs.
- `docs/SPATIAL-XR.md` re-measured `navigator.xr` on 45.5.0: absent; stock Electron still cannot reach a headset.

### stdio sidecar sources (the sensor bus's missing half)

- **`POST /api/sensors/stdio` + `DELETE /api/sensors/stdio/:id`** (`src/server/sensorBus.ts`): an **operator-configured** external tool becomes a sensor source - the app spawns the operator's command **without a shell** (argv array), **scrubs `EH_PASS` + `EH_AUDIT_LOG` from its environment**, reads **JSON Lines** from stdout (`{kind, payload, ref}`) into bounded `Observation`s (256 KB line cap, 20/s rate cap - a flooding sidecar is stopped, not trusted), reports honest `off`/`error`/`live` state, and is stopped + unregistered by `DELETE`. The **model can observe a live sidecar (`sensor_observe`, `ask`) but has no tool to configure, start or stop one.** This is the clean extension point that keeps bespoke hardware out of the harness: a scanner sidecar, a robot telemetry daemon, a printer-camera bridge all become plain sources (`N4b` path for a Linux `tribuutscan` sidecar). 79 sensor-bus checks (was 68) incl. spawn/JSON/scrub/rate/kill.

### 3D scanner research and vision robustness

- **Creality CR-Scan Ferret identified, probed, first capture** (`docs/SPATIAL-SCANNING.md` "H4 live test", `docs/PENDING-SENSOR-3D.md`): USB `VID_2BC5&PID_069C` (Orbbec); its RGB camera works as a camera source (640x480 verified) and **the bundled engine's vision lane described a real frame from it**. **Depth is not available**: Orbbec's own issue #136 states the device "uses a dedicated SDK" — colour, IR and IMU are reachable through a patched Orbbec SDK, depth is gated by the vendor. The open path (a Linux raw-UVC sidecar through `POST /api/sensors/stdio`) is documented, not shipped. **3D scanning is not a feature of this release.**

- **Creality CR-Scan Ferret (H4) identified + probed + first capture** (`docs/SPATIAL-SCANNING.md` "H4 live test", `N4b`): USB `VID_2BC5&PID_069C`, Orbbec; Depth/IR/RGB camera interfaces; **RGB 640x480 @ ~15 fps real frame + non-blank pixels + PNG verified**; **Depth + IR not exposed as webcam streams -> Orbbec SDK v2** (does **not** require NVIDIA; `Creality Scan` needs CUDA and isn't installed; nothing downloaded; no 3D source class yet). **Vision model on the physical capture verified** (`gemma4-e4b` + `mmproj`, `POST /api/sensors/camera/look lane=engine`, accurate description).
- **`look()` vision `numPredict` 180 -> 400** (`src/server/sensors.ts`, engine + Ollama + BYOK): on thinking models (`gemma4-e4b`), `numPredict=180` can be consumed by `reasoning_content`, hitting `finish_reason=length` with empty `message.content`, so `camera_look`/`sensor_observe` returned "no text" on complex frames; fixed + `sensors:test` + typecheck + live re-test green. No other behaviour change.

### Docs
- `README.md` rewritten to match this release (features, platform table, known issues); `AGENTS.md` trimmed to rules + current notes; `docs/SENSORS.md`, `SECURITY.md`, `PRIVACY.md`, `ARCHITECTURE.md`, `ROADMAP.md` brought current.

### Electron 45.5.0 (H1; security — 42 was EOL 2026-10-20)

- `electron` `^42.0.0` -> **`45.5.0`** exact (Chromium **156**, Node 24; package.json `allowScripts` for npm 11 `allow-scripts`; native `better-sqlite3` + `node-pty` rebuilt clean; no app code change). **Full `npm test` 25 stages / 761 + 14 smoke ALL PASS on Electron 45.5.0**; `secrets:test:electron` ALL PASS; real-window permission matrix ALL PASS incl. `display-capture` refused; approvals + hardened-browser + Sensors/Radar real-window ALL PASS; `npm run build`.
- `docs/UPGRADE-ELECTRON.md` marked executed; `docs/RELEASE.md` (macOS 13+ floor; 45 EOL 2027-04-27; 46 stable 2027-01-05 Node 26); `docs/RUNTIME`/`SECURITY`/`README` truth; `docs/SPATIAL-XR.md` `navigator.xr` re-measured on 45.5.0 (**absent**; still no stock-Electron headset path); `docs/SPATIAL-SCANNING.md` renderer facts snapshot.
- **`0.0.5a` shipped Electron 42; this upgrade is on `main`, not retroactively in `0.0.5a`.**

## [0.0.5a] - 2026-11-27 - the sensor bus, Sensors panel + Radar, hardened browser seam, fail-closed permission re-reads

**A generation tick.** Nothing is breaking; everything below is additive. Every stage is green (25 stages, 761 checks, 14-stage end-to-end smoke, `secrets:test:electron`).

### The sensor bus (S3 N1-N3) - the totem's plumbing

- **One way a sensor reaches the agent** (`src/server/sensorBus.ts`): a registry where every source is OFF until the user starts it; a bounded `Observation` (text or small JSON, 64 KB cap, 200-entry in-memory ring, **retention none**); never a stream, pixels or points. Sensing is permission `ask`.
- **The agent's handle `sensor_observe`** - one observation per approved call; permission `ask` on EVERY use (in the always-ask floor); cannot start anything; refuses unknown / off / halted / failed states honestly. `docs/TOOLUSE.md`.
- **Watches** - a standing question the user defines, asked on an interval (>=2 s), ending on its own (millisecond-precise deadline, <=30 min, <=8 at once, optional word filter `contains`); user-created, visibly listed, removable. A `sensor.observe` audit line is written only for sources that can actually sense (`asks !== false`).
- **The one switch `POST /api/sensors/stop-all`** - the model-independent stop; reachable in one press; no confirmation; no press-and-hold: every source off, **connected sidecars dropped**, every watch removed, **the bridge closed**, and the bus **halted** (nothing can start, watch or observe - not even `camera_look`) until `POST /api/sensors/resume`. Set/lifted only by those user routes; never creatable by the model.
- **`ehc-bridge/1`** - a token-gated loopback listener for ROS 2 sidecars / scanners / switch boxes; first line `hello` with a per-launch token (timing-safe); then observations only; 256 KB line cap; 20 obs/s per connection; validated ids; reserved built-in ids can't be claimed; a replaced connection can't report off; token in `~/.eventhorizon/sensors.json` (owner-only; **refused to the agent** like the runtime descriptor; **never crosses the API**); `POST /api/sensors/bridge/open` / `/close`.
- **The camera is the first registered source** (`camera`, live only while its window reports in; `POST /api/sensors/camera/stopped` reads off at once; a window-owned source can't be started from the bus); the **simulated lidar** (`sim-lidar`, 36 sectors, 5 m, no model call, off until started) proves the pipeline with zero hardware. `POST /api/sensors/:id/start|stop`, `/observe`, `GET /api/sensors`, `GET /api/sensors/observations`. A created watch is returned serialisable.
- **Machine-wide events over SSE** (`sensor`, `sse.broadcastAll`): every window hears observations, watch fires, watch-list changes, halt, bridge.
- **Tests:** `sensorbus:test` (68, incl. a real TCP sidecar, the halt, reserved ids, rate/size caps, malformed-scan refusal), `sensors:test` (37); real-window drive `VERDICT: ALL PASS`.

### Sensors panel + Radar view (the bus's face; `docs/SENSORS-ACCESSIBILITY.md`)

- **Sensors tab** (`src/renderer/SensorsPanel.tsx`; appended last so saved tab indices don't move): sources off until started; Observe; per-source Stop; live Sweep only for sources that cost nothing; watches (question, source, interval, duration, word filter; countdown; fire log; caps + "each ask can be a model call" stated; real `<form>`, `aria-label`s); bridge open/close (token never shown); recent observations; **Stop everything**; readings shown as **sentences, never raw JSON**; `src/shared/radar.ts`.
- **Radar** (`src/renderer/RadarView.tsx`): SVG planar scan; 36 sectors; range rings in metres; **nearest obstacle in amber AND as a sentence which is also the accessible name**; ahead marker; `prefers-reduced-motion`; honest empty state. One computation feeds picture and words.
- **Always-reachable stop in the status bar** (`src/renderer/StatusBar.tsx`): shown whenever anything is live or watching; one activation; `sensors: N live` / `N watching` + **stop all sensors / resume sensors**; **ARIA live region**; a physical switch can map to the one route.
- **Keyboard/focus**: rows are kept by id (reconciled store; focus survives polls); the source picker shows what it holds (focus-gated change; first source default).
- **N3b (partial):** no press-and-hold arming; no confirmation for the stop; ARIA live regions; `prefers-reduced-motion`. Spoken/haptic multi-channel alerts and switch-class input remain open (worklist).
- Camera window honours the switch on its heartbeat; a stopped source reads off at once; Start camera refused while halted; says why.

### Hardened browser seam (S4 B1; `docs/BROWSER.md`)

- `src/shared/browserPolicy.ts` + `src/main/browser.ts`: a **separate in-memory browser session with no preload**, **every permission denied**, no node integration, only public http(s), loopback/private blocked by literal/name/resolved record (incl. IPv6 forms + `parseIpv6`), `window.open` denied, **downloads cancelled**, cannot see or reach the app runtime; `BrowserChrome`; pop-out kind. 90 checks; verified in the real window. (`browser_*` tools are the next step.)
- **Screen capture refused explicitly on every window** (`display-capture`; previously refused only by accident; Electron-45-ready).
- **Sensor bridge token file refused to the agent** (`~/.eventhorizon/sensors.json`, incl. 8.3-alias / long-name forms; and `.eventhorizon/sensors.json` in shells).

### Security hardening

- **Permission config re-read, not cached** (`src/server/tools.ts` `readPermissions`): removes a `mtimeMs + size` cache key that could return a stale permission table on a same-size rewrite in one tick (caught by a flaky guard test; it failed closed either way, but a permission is a security decision and must reflect the file exactly). **Unchanged:** `broken` / unparsable-config **fail closed**; absent -> defaults; unknown word -> `ask`; always-ask floor at the permission layer. `guards:test` 49 + an 8x stability run.

### Research (docs/, no code)

- `docs/SPATIAL-SCANNING.md` (3D scanners; device-agnostic; measured 200k-pts JSON 17.73 MB vs binary PLY 2.86 MB; carry a file ref, never points; core vs premium; a one-line probe for the operator's scanner), `docs/SPATIAL-XR.md` (VR/AR; **stock Electron cannot reach a headset - measured**; no-sideload WebXR + VRChat OSC path; base core / advanced premium), worklist updates; **Electron 42 reached EOL 2026-10-20 -> `docs/UPGRADE-ELECTRON.md`** (42->45.5.0 runbook; one `display-capture` posture change already applied + baselined; headroom-window plan H1-H6).

### Versioning

- `package.json` `0.0.5`, `APP_VERSION` `0.0.5`, lockfile mirrored. **Tag `0.0.5a`.** The letter is the minor re-release inside the version. Unsigned; no telemetry; no model weights.

### Verification (this cut)

- `npm run typecheck`; `npm test` **25 stages, 761 checks, ALL PASS**; `npm run test:integration` **14**; `npm run secrets:test:electron` **ALL PASS**; `npm run build`; sensor bus **68**, sensors **37**, approvals **49**, guards **49** (+8x), wsguard **29**, browserpolicy **90**; real-window permission matrix **ALL PASS**; real-window Sensors drive **ALL PASS**; known issues below unchanged.

### Known issues (not hidden)

- Windows compositor: under heavy GPU load a window can present a stale frame; a single click recovers it. All in-app triggers found so far are fixed; the machine-level trigger is under investigation (`docs/GPU.md`).
- The detonation lane needs an OS sandbox backend (WSL2 namespaces on Windows, bubblewrap on Linux, Seatbelt on macOS) and refuses plainly without one; the microVM (`sbx`) is optional and not shipped. On hosts where the canary times out or the backend cannot hide the host FS, the detonation namespace end-to-end skips with a stated reason; genuine regressions still fail.
- Speech-to-text needs whisper.cpp and a language model; never bundled - optional checksum-verified download on Windows (x64/ARM64) + Linux x64; macOS install via package manager. TTS BYOK lane configured = consent.
- **macOS unsigned** (macos-latest, arm64, engine-less, notarize false): Gatekeeper right-click > Open. **Electron 42 is EOL** (this release still ships 42; upgrade to 45.5.0 is planned in `docs/UPGRADE-ELECTRON.md`). Requires no account; ships no model weights; no telemetry.
- NOTICE attribution: llama.cpp (MIT, vendored chat templates), Tencent LoopForge (MIT, SOP engine), AfterImage Engram (subprocess import), plus Monaco/SolidJS/Electron/OpenCode/VSCodium.

## [0.0.4c] - 2026-11-27 - approvals, grants, hardening sweep, real shells, side files

- **Interactive approvals and grants - the safe middle between "refuse" and "auto-approve everything".** An `ask` tool now reaches a human: the window shows a card with exactly what will happen (the diff for an edit, the command for a shell call, the question for a look), the run genuinely waits (`awaiting_approval`), and the decision binds to the exact arguments that were raised. Approve once, approve for the session (a revocable, in-memory grant - listed beside the status bar), or deny; a declined call is not re-prompted in the same run; a cancel or the operator pause ends any wait at once. Tools that sense (`camera_look`) ask on **every use by policy** - the server refuses to let a grant cover them, and a build may extend that list but never reduce it. The agent cannot write `.harness/config.json` or `.harness/memory.md` (the files that define its own permissions and replay into every prompt), by tool or by command. Gated SOP agent nodes can now ask the same way (`approvals: "interactive"` on the run). Tested by `approvals:test` (49 checks) and `guards:test` (49 checks) and proven in the real window: deny leaves the file untouched, approve changes exactly what the card showed, a grant answers the next call with no prompt.
- **Hardened - sweep findings (six audits, ~120 verified findings).** Windows 8.3 short names (`HARNES~1/SECRET~1.JSO`) no longer walk around the credential refusal: every path check also runs on the long name (measured: the JS `realpath` leaves the alias exactly as asked, the native one does not). `grep` - which is `allow` - drops every hit from a file `read` refuses, in long and short name forms. The runtime descriptor that holds the API password is refused by name, and the password is scrubbed from the environment of every command the agent runs. Permission values that are not `allow`/`ask`/`deny` fail closed; an unparsable `config.json` fails closed (with reading still available); the longest matching `mcp_*` prefix wins; the always-ask floor is enforced at the permission layer too. `edit`/`write` refuse non-string arguments (an object used to land as `[object Object]`, a missing key truncated the file, both reported as success) and write through a temp file + rename. The headless HTTP handler no longer dies on a thrown route - a malformed path answers 500 and the runtime stays healthy. A cancelled session accepts its next prompt (the cancel flag used to stick until the restart). The renderer no longer aborts a request at 90 s (local turns legitimately take minutes; an approval wait longer), a failed call no longer renders as an empty "echo" bubble, in-flight turns are per session, and the tool ledger parses the server's actual format (it never had).
- **The detonation lane's WSL2 guest detaches ALL host drives** - WSL automounts every fixed drive under `/mnt`, and only `/mnt/c` was detached, so unclean guest code could read the other volumes (measured live: c/d/e/f/g were visible). Now all of `/mnt/*` is detached and proven from `/proc/mounts`; the suite passes on a machine with five drives mounted. Also: a configured `sbx` backend now runs the sbx runner instead of falling through to Seatbelt, and ns-native success with a stated hostfs exposure counts as ok.
- **`bash` is a real shell** (operator decision): pipes, redirects and `&&` work, npm/npx start through their Windows shims, and the whole process tree is killed on the 15 s timeout (the old argv mode left grandchildren running and could not start npm at all).
- **Local side files** (operator decision): the installers register ~45 text/code file associations - "Open With" and double-click open the file in the workbench editor; drag-drop and `app.open-file` land in the same place. Files outside the session worktree are read and written by main with the credential refusals (secrets, `.env`, keys, the runtime descriptor; binaries refused; 2 MB cap; staleness check before Save; failed reads render read-only). The agent's tool jail is untouched.
- **Speech additions** (operator decisions): `whisper-server` is now a real engine path - spawned once on demand, kept warm, audio POSTed to `/inference` (it previously ran with CLI flags and just timed out); the transcribe route has its own 24 MiB body budget, making the 8-minute promise real; TTS gains a **BYOK lane** - set `tts.byok {provider, model, voice}` and text leaves the machine only for that endpoint (configuring it is the consent; pinned connection; every use audited).
- **macOS builds via GitHub-hosted runners** (operator decision - no Mac needed): `release-mac.yml` builds unsigned .dmg/.zip on macos-14, gated on the full test suite, engine-less like the Linux releases.
- **Docs truth pass** from a full planning audit: 28 stale or false claims corrected (ROADMAP stage counts and shipped rows, README status/tags, BACKEND contradictions, SENSORY adapters/tools, PRIVACY catalog platforms, RUNTIME sizes). Two research memos landed: `docs/SECURITY-COMPARISON.md` (EHC vs 13 peer harnesses, sourced - where we are ahead: authenticated local API, digest-bound approvals, fail-closed defaults, credential refusal, the detonation lane; where we lack: egress proxy with credential masking, signed releases, tamper-evident journal, canaries) and `docs/SENSORS-ACCESSIBILITY.md` (the physicalization totem with disabled users as a primary lens: HID assistive pages, ISO 13482, switch-first architecture, the armed-toggle findings).
- Smaller: the bundled engine's port moved to **8905** (8901 stays with the training box); a screenshot on a remote lane raises an approval card; `remember` is `ask` with size caps; one-shot approvals for screen captures name the endpoint; `run_js` approval cards show the model-written code; the model can no longer *extend* the configured detonation timeout; one shared engram resolver (a dev-machine path left the source); the AgentWatch acknowledgment store moved out of the agent-writable workspace; MCP tool-name collisions are audited instead of misrouting; webfetch redirect overflow is an error instead of an empty success.


- **`camera_look` tool: the agent can look through the camera** (permission `ask`, like every tool). Only while the user has the camera window open with the camera started, and **only with a model on this machine** (the engine's vision lane or Ollama) - nothing the agent does can send a frame off the computer, and tool arguments cannot pick a lane (tested with a forged `lane: "byok"`). The model lane is checked before the camera is touched; one frame is requested from the open window, described, and discarded; the window reports in while live so the tool can say whether the window is closed or the camera is off; the user sees a note whenever the agent looked.
  - Camera window: the start now says which camera it is trying and the button is a **Cancel** while starting (a late stream from the cancelled attempt is closed). With a dead OS default camera the first start is long (measured 20.7 s) and every later one is instant.
- **Camera window (sensors S3a).** A pop-out that is the only place the camera may be opened: off until **Start camera**, a live indicator while capturing, stopped when the tab is left or the window closed. **Look** sends one frame with a question to the local engine's vision lane by default. **BYOK Vision is a loud opt-in** - the endpoint is named in the consent box, on the button and in an always-on banner; consent lasts for the window and is never saved; the server refuses a BYOK look without it (403, no request) and audits every look by lane and byte count. A Presence tab shows a built-in 2D face or an image/GIF of the user's choice.
  - Measured with a Logitech HD Pro Webcam C920: first frame in 0.5-1.0 s at 1280x720; the main window is refused the camera before and after. The OS default camera on that machine is a VR headset's sensor, which never starts - the window tries the default and then the other inputs, says which camera it fell back to, and remembers it (11.2 s once, 0.5 s afterwards). Attempts are not cut short on a timer: a device stuck starting blocks the next camera start in Chromium (measured), so bounding them made the working camera fail.
  - **Look lanes: the engine's vision lane, Ollama (local), or BYOK Vision.** The Ollama lane lists only the models Ollama itself reports as vision-capable and never downloads; measured live: `gemma4:e4b` described a webcam frame in 15.8 s including model load, all on this machine.
  - Tests: `sensors:test` (37 checks, offline, against a loopback stub that records every request).
- **Optional speech-engine download for Linux x64.** The Sensory panel now offers the official whisper.cpp Ubuntu build (a tar.gz) alongside the Windows ones - same rules: pinned URL, exact size, the published SHA-256, deleted on any mismatch. A small tar.gz reader (`src/server/targz.ts`, no dependencies) flattens the archive's entries, restores the loader symlinks the whisper.cpp Linux build needs (`libwhisper.so → libwhisper.so.1 → libwhisper.so.1.9.6` - re-created as symlinks, or as copies of their targets where the filesystem refuses symlinks), and refuses path traversal, corrupted headers and oversized archives. Tested against real archive bytes: `sensoryfetch:test` is now 62 checks.
- **Fixed: device pickers stored a device nobody chose.** Chromium fires `change` on a `<select>` when its option list is rebuilt; the microphone and camera pickers took it as the user's choice. Options now stay stable while the devices are unchanged, and a change counts only when the picker has focus. (This was also the cause of the empty stored microphone choice in 0.0.4a.)
- **Linux installers for 0.0.4a published** (AppImage, deb, rpm) from the same commit as the Windows ones (`739c68e`), built on Ubuntu 26.04 in WSL and launched under WSLg: runtime healthy on 0.0.4, editor and terminal present, camera refused, clipboard granted, no chat overflow. Engine-less as before.
- Design documents, nothing implemented: `docs/SENSORS.md` (camera window and agent presence, detection, lidar, RF/EM, a ROS 2 bridge for robotics) and `docs/BROWSER.md` (a minimal, hardened browser window).
- **Fixed - on `main`, not in the 0.0.4a artifacts:** the Toolchain Doctor showed its Windows install footnotes on every platform.
- **Hardened - on `main`, not in the 0.0.4a artifacts:** the permission *check* stage now refuses any webContents that is not one of ours, and any sub-frame - the rule the *request* stage already applied. Unreachable in 0.0.4a (remote frames and navigation are blocked); closed ahead of any embedded web content (`docs/BROWSER.md`, step S4.0).

## [0.0.4a] - 2026-11-25 - speech-to-text, optional downloads, UI/UX sweep

**Policy change (operator decision): zero telemetry, zero cloud, downloads only when you click.** Nothing is ever fetched, installed or reported on its own; the app is fully usable offline. What is new is that the user can *choose* to download a sidecar or language model from its official source, and gets an official link for anything else.

### Added

- **Speech-to-text works in the composer.** A microphone button: press to record, press again to transcribe with whisper.cpp on your own machine. While recording the button stays pressable and shows a live level meter, a clock and a discard button; recording stops by itself at 60 s. The transcript is inserted into the composer for review - it is never auto-sent. A picker chooses between several inputs and the choice is remembered.
  - Verified end to end in the real app with a synthetic speech source through the real button, recorder, WAV conversion, server route and whisper.cpp: 13 s of speech transcribed in 2.3 s with no log lines in the text. Real microphones (4 inputs on the test machine) open, meter and release on every path (stop, discard, component teardown).
- **Optional downloads in the Sensory panel** (`src/server/sensoryfetch.ts`): the whisper.cpp engine for Windows x64 and ARM64, and eight language models (English-only and multilingual, 75 MB to 1.5 GB). Each row is pinned - official URL, exact size, the SHA-256 published by the source - and a file that does not match is deleted, never installed. One download at a time, progress, cancel, 60 s stall timeout. Only `github.com` and `huggingface.co` (and their download CDNs on redirect) are ever contacted, and only after a click. The catalog is generated from the sources' own metadata (`scripts/generate-sensory-catalog.mjs`); all ten pinned files were re-downloaded and matched before release.
  - Verified in the real app, from the panel's own buttons: engine from github.com (1.3 s), model from huggingface.co with a matching on-disk SHA-256, a 1.4 GB download cancelled mid-flight leaving no file or `.part`, and installed items refusing to download again.
- **Every missing tool in the Toolchain Doctor has an `install` link** to its official page - 66 commands across the 31 language packs (Rust, Clang, GCC, Ruby, Node, Python, Go, Java, Docker, …), with Windows footnotes where "install it" has a second half (Rust needs the MSVC Build Tools, bash comes with Git for Windows). Links open in your own browser and are checked against an allowlist (`src/shared/externals.ts`) in the main process first. Nothing is bundled or installed by the app.
- **Spoken language and model choice** in the Sensory panel: 89 languages plus "detect automatically"; a model installed by hand can be picked with **use**. Preferences stay on the machine.
- `ehc:want-panel` window event: a component can ask the workbench to open a panel by id (the mic button uses it to take you straight to speech setup).
- Tests: `npm run sensoryfetch:test` (new, ~60 checks, fully offline: allowlist, ZIP reader, download loop against a loopback stub, verify-then-install with injected bytes). `npm run sensory:test` now exercises the real path when whisper.cpp is installed and transcribes a real sample when `EH_STT_SAMPLE=<speech.wav>` is set.

### Fixed

- **The editor and the terminal were missing at launch** since in-place session switching landed (2026-11-18). `sessionVersion` started at `0`, which a `Show` treats as off, and only a session *switch* bumped it - so on the boot session files opened as tabs with no editor behind them, and no shell existed, until you switched sessions. It now starts at 1. Verified: Monaco and the PTY are present on the first paint.
- **Clipboard copy and terminal paste were broken in the last 0.0.3e build** (`b05fcc0`, published 2026-11-25). The Electron permission handlers added for the microphone denied everything except media, which refused `navigator.clipboard.writeText` / `readText`. Correcting the record: that commit's stated root cause was wrong. Electron **grants** permission requests by default (measured with no handlers: microphone, camera, clipboard and notifications all `granted`), so the app never denied the mic, and the "fix" only removed permissions. The policy now: our own windows keep the default, the camera is never granted, a window we did not open gets nothing. Verified in the real app: clipboard read/write and notifications `granted`, microphone `granted`, camera `getUserMedia` refused with `NotAllowedError`.
- The mic button could never stop a recording: it was disabled while recording and the second press returned early.
- `transcribe()` appended whisper.cpp's stderr log lines (`read_audio_data: …`) to the transcript. It reads stdout only, validates that the input is a WAV, caps its length, and reports the real exit status on failure.
- Speech detection knew three model file names; it now finds any `ggml-*.bin` and `whisper-cli` on `PATH` (package-manager installs), and picks the best installed model, preferring the English-only one when English is selected.
- **Composer overflowed the chat column** on a 1280×720 logical display: the Send button sat 101 px off-screen and the mic picker expanded to its longest option.
- The panel tab strip could be crushed to a 22 px clipped band when the editor took its floor.
- The Sensory panel kept showing "installed" after files were removed by hand; it now re-checks when asked for and when the window regains focus.

### Changed - UI/UX sweep (measured at 1268×638 CSS px, a 4K display at 300 %)

- Composer: the input owns its line and is three lines tall; mic, picker and Send sit on their own row. The token budget, auto-approve and speech controls fold under **options**; the states that change what the agent may do stay visible as flags on the model row (**auto-approve**, **speaking**). The message list grew from 143 px to 243 px.
- Panel tabs: no visible scrollbar, a vertical wheel scrolls the strip, and the active tab is scrolled into view.
- One dark scrollbar style throughout (the message list and code blocks showed white tracks).
- Microphone labels shortened ("Default · Microphone (Logitech PRO X Gaming Headset)").
- Chat column overflow is 0; nothing in it extends past the window edge.

### Docs

README, PRIVACY, SECURITY (egress inventory extended with the download and link paths, and the camera/microphone policy), SENSORY, RELEASE, NOTICE, AGENTS.md (download policy, test stages) and UIUX-AUDIT brought up to date. PRIVACY previously placed the CSP in the main process (it is a meta tag) and described the detonation lane as a microVM (it is WSL2 namespaces / bubblewrap / Seatbelt; the microVM is optional).

### Known issues

- Linux and macOS: no in-app engine download yet (the Linux asset is a tar.gz; macOS ships none). Install whisper.cpp with a package manager or build it - it is found on `PATH` - and models still download from the panel. Linux AppImage/deb/rpm were added to this release on 2026-11-26 from the same commit (see Unreleased for how they were checked); they ship engine-less.
- The macOS keyring proof is still pending.
- A real voice through a real microphone was not machine-tested (no speech source at the agent's end): capture, metering, release and the full transcription path are verified separately; say the word if anything feels off.
- The 0.0.3e assets on GitHub are the `b05fcc0` build and contain the clipboard regression above; 0.0.4a supersedes them.

## 0.0.3e re-publish (2026-11-25, later builds)

The 0.0.3e assets were replaced during 2026-11-25 without a new tag. Recorded here because the builds were published:

- **Fixed: the BYOK key test's probe shape was pathological for thinking models.** Measured on NIM's glm-5.3-flash: a `max_tokens=1` probe took **84 s** (the single token spent on reasoning, empty content) and blew the test's 30 s cap, while a real agent budget (1024) finished in 23.8 s - the model's per-request latency dominates, not token count. The test now sends a 128-token budget with a 120 s timeout, so "test" measures the KEY (it reports the real round-trip latency). Also recorded: NIM's `/models` catalog is account-scoped - a listed model can still 404 for chat on the account.
- **Fixed: the DNS pin broke the BYOK lane on Node/Electron with autoSelectFamily** (found by the operator's own key tests: every provider test failed `endpoint unreachable: fetch failed` in the new install). Node's happy-eyeballs lookup path (`options.all === true`) consumes the ARRAY callback form; the pin served the single-address form -> `ERR_INVALID_IP_ADDRESS` on every pinned fetch. `dnspin.pinnedAgent` now serves both contracts (proven against the real openrouter.ai endpoint from plain node, and netpin:test on loopback). webfetch shared the same latent bug via the extracted helper - fixed together.
- **BYOK model catalog probe**: `GET /api/secrets/:provider/models` fetches the provider's own `/models` (pinned connection, operator base URL only, model ids are public catalog data). The Models panel gains a **models** button per provider: the endpoint's catalog appears as a list; clicking a model sets it as that provider's model. Smoke-covered offline via a local stub.

- **Panels fill the window** and the composer gained a **BYOK quick-switch** listing the selected provider's own model catalog.
- **Composer microphone button** posting to `/api/sensory/transcribe` (speech-to-text needed a sidecar and could not stop a recording - see 0.0.4a).
- Electron session permission handlers were added for the microphone. **The final re-published build (`b05fcc0`) broke clipboard copy and terminal paste** by denying every other permission; fixed in 0.0.4a.

## [0.0.3e] - 2026-11-25

- **BYOK keys are sealed with the OS keychain** (Electron `safeStorage`: DPAPI on Windows, Keychain on macOS, libsecret/kwallet on Linux). New `src/server/secrets.ts`, `/api/secrets*`, and a BYOK section in the Models panel: save a key, see how each stored key is kept, seal existing plaintext values in place, two-step remove. Where no keychain is reachable (the headless runtime, Linux without a keyring) a saved key stays plaintext and the panel says so in warning colour - never a silent downgrade, and a sealed key is refused with the reason rather than guessed at. Keys are never returned by the status API, never shown after saving, never logged.
  - Verified end to end on Windows: the built app seals a key, a fresh launch decrypts it, the agent lane sends the decrypted key to the configured endpoint; the same file handed to a headless runtime is refused with nothing sent. The module's POSIX behaviour is verified on Linux (WSL2, `0600` file / `0700` backup folder); the Linux keyring proof is verified native on GNOME/Wayland (Strix, `gnome_libsecret` v11); the macOS keyring proof is pending its own machine.
  - First-launch window closed: on a brand-new profile Chromium writes its wrapping key ~10 s after launch, so the first seal now WAITS for it (settle-before-seal). Measured against the built app: the save waited 10.1 s, the app was force-killed immediately, and the relaunch decrypted the key. (An envelope design was considered and rejected: a data key wrapped by `safeStorage` depends on the same unwritten key and would not have helped.)
- **Stored BYOK providers are selectable in the composer**: a provider saved with base URL + key + model appears in the model picker (and profiles) as `byok:<provider>` and routes turns through that endpoint. A missing or unreadable key there is a stated failure, never a silent reroute. The panel shows each provider's endpoint and model, and **test** fires one 1-token completion through the same call the agent makes.
- **Plaintext backups before sealing**: "Encrypt stored keys" is gated behind a backup the panel saves to `~/.eventhorizon/backups/<timestamp>/secrets.json` (outside every workspace; agent tools cannot reach it; deletable in the panel once moved somewhere safe). A deliberate two-click bypass exists and says "NO backup was taken" in its verdict.
- **Credential denylist covers a relocated secrets file.** `EH_SECRETS_FILE` can place the file under any name, which the name-based rules did not know. `safePath` now compares the resolved path and the shell rule refuses the configured name. An empty `EH_SECRETS_FILE` means "not set".
- **BYOK lane pins its connections (DNS defense in depth).** `chatOpenAI` now resolves the configured endpoint's addresses once per call and connects only to them (shared `src/server/dnspin.ts`, also used by webfetch). The operator's `baseUrl` remains the authority (BYOK has no private-range block - llama-server/LM Studio/vLLIP LAN endpoints stay supported); the pin means DNS cannot relocate the key mid-session. A DNS failure is an honest `endpoint unreachable: dns: ...`. `netpin:test` covers loopback, an unreachable endpoint, and dead-name resolution.
- **MCP env secret references.** MCP server configs (`env`, command, args) may write `"GITHUB_TOKEN": "${secrets:github}"` - resolved through the BYOK keychain when the server starts; tokens live sealed, never in `config.json` or a log; a missing/unreadable reference fails the start with the reason; the audit records referenced provider names only. `mcpsecrets:test`.
- **Usage rollup:** `usageSummary` now reports per-model call counts; the Runs panel footer shows total tokens and turns by model.
- Tests: `secrets:test` (plain node, ~90 checks - also run on Linux/WSL2), `secrets:test:electron` (real keychain: two launches plus a fresh-profile crash scenario, four Electron processes), `/api/secrets` and the BYOK picker/lane in the end-to-end smoke, relocated-file cases in `wsguard:test` and `detonate:test`.
- Docs: SECURITY.md, PRIVACY.md and ENCRYPTION.md now state exactly what is built and what was verified. PRIVACY.md previously claimed an "encrypted file fallback" that did not exist. Closes audit item 17.

## [0.0.3d] - 2026-11-23 - Linux packaging + Omarchy

- Linux **AppImage and deb packaged and verified live** on Omarchy/Arch (author email added for the deb maintainer field).
- An **Omarchy shell plugin** ships in `integrations/omarchy/` (sessions-bar widget + panel).
- README refresh: detonation lane documented with its per-platform sandbox.

## [0.0.3c] - 2026-11-22 - follow-up audit hardening (assurance truthfulness)

Remediation of the 0.0.3b follow-up audit (P0 security correctness + P1 containment):

- **Seatbelt tree lifecycle is truthful**: the macOS runner no longer asserts `treeTerminated: true` without verification - the child spawns detached (own process group, group-kill on timeout) and a pgrep confirmation by unique artifact marker decides the flag on EVERY path; failure to verify reports false.
- **DNS rebinding closed**: webfetch connections are pinned to the validated addresses via an undici dispatcher whose lookup returns only pre-approved IPs - validation and connection cannot resolve differently; redirect hops each get their own pinned agent.
- **Reserved-address table completed**: full special-purpose IPv4/IPv6 coverage (IANA, TEST-NETs, benchmarking, multicast, reserved, broadcast, documentation prefix).
- **Filesystem snapshot honesty**: an incomplete baseline (5000-file / size caps) refuses detonation; an incomplete post-scan fails the diff - never a silent pass.
- **WSL guest node resolution fixed**: the pipeline now execs the discovered `$NODE_BIN` (the hardcoded `/usr/bin/node` contradicted the dynamic lookup - a distro with node elsewhere failed despite a working install).
- **Streaming output budgets**: runner output is capped while streaming (BoundedOut); exceeding the budget terminates the run instead of accumulating unbounded memory.
- Regression tests: expanded reserved-range cases, snapshot honesty, output-budget termination.

## [0.0.3b] - 2026-11-22 - detonation sandbox hardening + cross-platform coverage

- **Detonation lane: real OS-level isolation, one backend per platform.** Windows: WSL2 namespace runner (mount+pid+net namespaces, host drives detached, privilege drop). Linux (incl. Arch/Omarchy): bubblewrap - unprivileged, full filesystem isolation (only the delivered artifact dir and the runtime visible), no network. macOS: Seatbelt (network denied, writes confined - Apple deprecates sandbox-exec; best-effort, stated). Artifact delivered into a private guest copy on every backend; the host temp dir never executes. Process-tree termination confirmed by pgrep on every completion path, timeout included. Network isolation verified from inside the guest.
- **Layered quarantine:** git baseline captured BEFORE execution + bounded fs-snapshot layer that catches git-invisible ignored-file changes; a quarantine failure fails the run.
- **CI is now the permanent adversarial reviewer:** the end-to-end detonation suite runs real artifacts on Linux runners and skips with stated reasons where the stack is absent (guest node missing, unshare privileges unavailable). Live CI iterations found and fixed: hardcoded node path, unbound `/usr/local`, Windows backslashes in the Linux guest, missing private staging copy, timer-path tree confirmation.
- Everything in [0.0.3a](#003a) carries forward.

## [0.0.3a] - 2026-11-21 - second public alpha (durable work + security consolidation)

- Durable Agent Run (Phase 1-4): runs are first-class SQLite entities with a validated state machine and append-only timeline; restarts mark in-flight runs `interrupted`; `POST /api/runs/:id/resume` re-drives the loop with the objective + timeline digest; Runs panel in the workbench; SOP gates survive restarts.
- Security consolidation from the external source audit: detonation quarantine baseline now captured BEFORE execution (P0); webfetch SSRF guard (private ranges/redirect hops/bounded reads); tool-call protocol persisted (no orphaned tool responses); tool-call budget (24/turn); bounded read/edit; credential denylist extended (.ssh, cloud credentials, .npmrc, docker config, private-key formats); MCP init failures tear the child down; SOP agent nodes receive earlier-node context; session worktree restored across restarts; audit log uses sha256 (was reversible base64).
- Right-click refactor: main-process context-menu relay + shader-layering exemptions (menu and toasts now always render on-screen); terminal right-click copy/paste; toasts top-center.
- Engine + LSP: engine registration survives stop/start cycles; LSP diagnostics (capability + URI normalization + pull-first); GGUF template auto-detection from embedded metadata.

## [0.0.2] - 2026-11-18 - alpha patch

- Linux/Wayland: renderer-load failures now show an in-window error page with the exact cause and fix instead of a blank window.
- Windows packaging: NSIS installer only; MSI target removed until real icon artwork exists (WiX `LGHT0094`).
- Trademark filing checklist added (`docs/TRADEMARK.md`); MIT core and commercial-artifact policy documented in README.

## [0.0.1] - 2026-11-17 — first alpha release candidate

First tagged alpha. (The `0.1.0` entry below was an internal pre-tag scaffold marker; the release line starts here.)

### Highlights
- Local-first runtime: attach-first single server, renderer holds no API credential (main-process proxy + single-use event tickets), zero-download model policy.
- Tools: permission gates with prefix patterns, workspace containment (sibling/symlink/junction/dangling-proof), bounded bodies, approval authority the model cannot self-grant, declarative read-only `run_js` batch.
- Agent: bounded loop with per-session serialization, cooperative cancel + global operator pause, SOPs with immutable script-node approval, checkpoints/forks, memory/engram, MCP, LSP, TTS.
- Workbench: Monaco + LSP, PTY, panels, session manager with live bulk delete, right-click file ops and text menu, capability discovery, approvals queue, real worktree in the status bar.
- Assurance: MIT attribution, RELEASE/ROADMAP/UIUX-AUDIT docs, four independent audit sweeps recorded and remediated, 12-stage `npm test` including an isolated end-to-end smoke, release workflow gated on tests + SHA-verified engine staging.

### Known issues (stated, not hidden)
- Windows compositor can present a stale frame under heavy GPU load; one click recovers. All in-app triggers found are fixed.
- `sbx` microVM, whisper STT, AfterImage engram, and `aw` CLI are not bundled — absent capabilities are stated plainly in-app; detonation artifact delivery into the VM is not implemented.
- Session switching reloads the workbench window; in-place tabs are roadmap.
- No app icon or code signing yet; Linux/macOS engine staging is roadmap.

## [0.1.0] - scaffold through first operational build

### Added
- Electron shell: multi-window, thin main process, preload auth bridge (IPC only).
- Local server (127.0.0.1, Basic auth, per-launch password): sessions, todos (SQLite WAL w/ memory fallback), worktrees, SSE events, ACP-compatible session endpoints, tool registry with allow/ask/deny gates.
- Language packs: 31 manifests (18 Tier 1, 13 Tier 2) driving lazy LSP/DAP, Toolchain Doctor, package-manager detection, ctags/regex fallback symbol index.
- Detonation lane: unclean-input router, tiered plans (review/execute/redteam), time-boxed microVM exec, git-status quarantine check.
- AgentWatch integration (opt-in): workspace/mailbox sweep, posture snapshot/diff, probe run/score, OTLP receiver lifecycle, acknowledgment store, gate v2 (acknowledged findings clear the block), canaries, loop detection.
- Engram glue: AfterImage subprocess (search w/ typed absence, TI-85 arithmetic verify); packs layout seeded.
- Skills: open Agent Skills standard, 31 generated stubs.
- Model router: Ollama direct (list + chat), BYOK OpenAI-compatible lane (.harness/secrets.json, gitignored), reasoning-model `thinking` capture, /think: effort levels.
- Engine manager Phase 1: bundled chonllama.cpp (chonk-buffer) sidecar — status/models/start/stop, GPU policy as engine flags (VVM_DEVICE_INDEX, GGML_VVM_HEAP_FRACTION, GGML_VK_VVM_POOL), local GGUF dir scanning. Verified against local build-vk binary (0.4.1-dev).
- Sensory S1: vision plumbing (image content parts both lanes), capability detection (eyes/ears/mouth), docs/SENSORY.md body plan.
- Workbench UI: activity bar, tabs, status bar, command palette (Ctrl+K), Monaco (language workers), xterm PTY terminal, Toolchain Doctor / Sandbox / AgentWatch panels, model+think pickers, shader background (WebGL2, intensity cycle, pauses when hidden).
- Runtime kit: runtime:init folder tree, headless serve, audit.jsonl, RUNTIME.md.
- Packaging: electron-builder config (asarUnpack natives, languages bundled, engine extraResources slot), CI (typecheck + drift check + engram shim), release workflow (publish never), MIT + NOTICE attribution (VS Code/Monaco, OpenCode, Electron, SolidJS, AfterImage/BlackICE, AgentWatch, chonkllama/VulkanVM, whisper.cpp, piper).
- Docs: ARCHITECTURE, SECURITY, PRIVACY, LANGUAGES, DOCKER, DETONATION, AGENTWATCH, ENGRAM_INTEGRATION, ENGINE, SENSORY, GPU (B70 training + 7900 XTX headroom policy).

### Notable live verifications
- End-to-end local completion via gemma4:e4b through the full stack; VRAM released after each call (keep_alive 0).
- PTY spawn/kill clean on Windows; stale-server guard proven (EADDRINUSE path); detonate router + approval gate verified in CI-style smoke.

### Known limits
- Renderer bundle ~4.8MB + 12MB TS worker (Monaco weight; lazy-load queued).
- better-sqlite3 v12 required on Node 26 (v11 fails source build — V8 API removals).
- Toolchain Doctor slow under heavy CPU contention (~80 probes, no cache yet).
