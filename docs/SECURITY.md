# Security

## Model

- Least privilege. Tools default to `ask`; writes outside the workspace are refused by containment, not by a permission value.
- Permission gate runs before execution, per tool pattern, per workspace, per agent mode.
- MCP servers run as subprocesses with env allowlist. Treat tool output as untrusted (prompt injection).
- Local server: 127.0.0.1 only, per-launch random password, Basic auth. No LAN exposure by default.
- Secrets (bring-your-own-key): `.harness/secrets.json`, gitignored, workspace-local. Saved from the desktop app, an `apiKey` is sealed with the OS keychain through Electron `safeStorage` (`enc1:` + base64; DPAPI on Windows, Keychain on macOS, libsecret/kwallet on Linux) and is bound to the OS user account - copying the file to another machine or another user does not reveal the key. `baseUrl` stays readable by design. Where the OS keychain is unreachable - the headless runtime (`npm run serve`), or Linux without a keyring - a saved key is stored in plaintext and the panel says so (`PLAINTEXT`); the runtime also refuses to *use* a sealed key there and states why. Nothing is ever silently downgraded or faked: Linux "basic text" encryption (a hard-coded key) is deliberately not enabled. The BYOK lane pins its connections to the configured endpoint's resolved addresses - defense in depth (a same-user local process cannot relocate the key by poisoning DNS); the configured base URL remains the operator's authority and BYOK deliberately has no private-range block.
  - Verified: the built app seals a key, a fresh launch after a normal close decrypts it, and the agent lane sends the decrypted key to the configured endpoint; the Linux keyring proof is verified native on GNOME/Wayland (Strix, `gnome_libsecret` v11). macOS uses the same Electron API and is pending its own proof: `npm run secrets:test:electron` inside a graphical session is the proof to run on each platform.
  - What this does not establish: a process already running as the same OS user can use that user's keychain, so this protects stolen files and copied workspaces, not a compromised account. Not end-to-end encryption, not transport encryption, not database encryption (`docs/ENCRYPTION.md`).
  - Known edge, closed: on a brand-new profile the key that wraps sealed values is written ~10 s after the first launch, or at once on a normal close - not when a value is sealed. The first seal on such a profile now WAITS for that key before sealing (settle-before-seal), so a save is durable the moment it returns; measured against the built app (save waited 10.1 s, immediate force-kill, relaunch decrypts). If the wait cannot confirm within 30 s, the save proceeds and says the durability is unconfirmed. Details: `docs/ENCRYPTION.md`.
  - Plaintext backups (taken before existing keys are sealed, also offered by the panel) live in `~/.eventhorizon/backups/<timestamp>/secrets.json` - outside every workspace, so agent file tools cannot reach them, and the shell credential rule refuses the filename. They are listed in the panel and deletable there once moved somewhere safe; they are plaintext by design and the panel says so.
  - The file is written owner-only (`0600`) where the OS supports it; on Windows it inherits the workspace folder's ACL. The status API never returns a key value, the audit log records provider names and storage state only, and the credential denylist still keeps agent tools from reading the file.
- CSP in renderer. contextIsolation true, nodeIntegration false. No remote content in windows.
- **Permissions (microphone, camera, clipboard, …).** Electron *grants* permission requests by default. EHC keeps that for windows it opened itself, scoped twice: the **microphone** to its own windows (speech-to-text), and the **camera** to the camera window alone (`src/main/index.ts`, `session.setPermissionCheckHandler` / `setPermissionRequestHandler`; membership is decided by window identity, not by URL). A webContents that is not one of ours, or a sub-frame, gets nothing, and **screen capture (`display-capture`) is refused everywhere** - refused explicitly since Electron 45, where it became its own permission. Do not replace these handlers with a deny-by-default list: that is exactly how 0.0.3e's last build lost clipboard copy and terminal paste.
  - **Camera frames** (`src/server/sensors.ts`): a frame goes to the engine on this machine by default. Sending one to a BYOK provider requires `allowRemote: true` in the request - the UI's consent lives only in the camera window's session and is never saved - and the server refuses with 403 before any request otherwise. Only providers with a key are listed, the lane list never carries a key, frames are validated (JPEG/PNG/WebP data URL, 2 MB cap; SVG refused) and never written to disk, and each look is audited by lane and byte count. `npm run sensors:test` covers the gate against a loopback stub.
  - Verified in the running app: clipboard read/write and notifications `granted`, microphone `granted`, `getUserMedia({video})` refused with `NotAllowedError`, screen capture refused, and with no handlers at all every one of them is granted (which is why the default is kept rather than re-invented).
  - The **check** stage applies the same rule: only our own main frame is granted anything.
- **The in-app browser window is a separate, hardened session** (`src/main/browser.ts`, `src/shared/browserPolicy.ts`): its own in-memory partition, no preload, every permission denied, only public http(s), loopback and private addresses blocked by literal, name and resolved record, `window.open` denied, downloads cancelled. It cannot see or reach the app runtime. The agent has no tool that drives it yet.
- **The sensor bus** (`src/server/sensorBus.ts`): a source is off until the user starts it; the agent gets bounded observations only, through `sensor_observe`, which asks on every use like `camera_look`. `POST /api/sensors/stop-all` is the model-independent stop - every source off, every watch removed, the bridge closed, the bus halted until the user resumes; the model has no tool that lifts it. The loopback bridge token (`~/.eventhorizon/sensors.json`) is refused to agent tools like the runtime descriptor. A stdio sidecar (`POST /api/sensors/stdio`) is an operator-configured program: it is spawned without a shell, with `EH_PASS` and `EH_AUDIT_LOG` removed from its environment, behind line and rate caps, and the model can neither configure nor start one.
- **Permission config is re-read from disk on every check** (`readPermissions`): no cache keyed on file time and size, which could return a stale permission table after a same-size rewrite. Absent config means the defaults; present-but-unreadable or unparsable means `broken`, and write and exec tools fail closed (`ask`). `npm run guards:test`.

## Network egress inventory (zero-telemetry sweep, 2026-11-24; extended 2026-11-25 for optional downloads)

Every outbound connection the codebase can make, classified. Re-verify with `node scripts/fixtures/telemetry-history-sweep.mjs` (history scan for analytics/updater symbols) plus a grep of `fetch(|http.request|net.connect` under `src/`.

| Destination | Where | Class |
|---|---|---|
| `127.0.0.1` runtime / engine / descriptor | `http.ts`, `index.ts`, `engine.ts`, `router.ts`, `api.ts` | Local-only. Server listens on `opts.host ?? "127.0.0.1"`. |
| Ollama (`127.0.0.1:11434` default) | `router.ts` | Local model lane, operator-configured. |
| BYOK OpenAI-compatible endpoint | `router.ts` | Operator-configured base URL + key; never a default host. |
| - | `secrets.ts` | Makes no network call. A key leaves the machine only toward the BYOK base URL above. |
| `html.duckduckgo.com` | `tools.ts` (`websearch`) | User-invoked tool, permission `ask`, no key, no identifier sent beyond the query. |
| Pinned public hosts | `tools.ts` (`webfetch`) | User-invoked tool, permission `ask`; SSRF guard + DNS-pinned connections. |
| `github.com`, `huggingface.co` (+ `*.githubusercontent.com`, `*.hf.co` on redirect) | `sensoryfetch.ts` | **User-clicked only**: a download button in the Sensory panel. Fixed catalog (`sensory-catalog.ts`), address checked against the allowlist before the request and on every hop, exact-size cap, SHA-256 verified against the value the source publishes, one job at a time, cancellable. A plain GET with the User-Agent `event-horizon-code`; nothing else is sent. |
| Official project sites | `main/index.ts` (`shell:openExternal`) | **User-clicked only**: an install link in the Toolchain Doctor or a project link in the Sensory panel. The URL must be https and on the allowlist in `shared/externals.ts`, and the IPC sender must be a trusted renderer. It opens in the user's own browser. |

The allowlist (`src/shared/externals.ts`) is the single source for both rows above and is covered by `npm run sensoryfetch:test`, including "a non-listed host is refused before any connection is made".

Sweep results (2026-11-24): no analytics/beacon/updater symbol in the source or in the full git history; no auto-update channel (`electron-builder.yml` `publish: null`); renderer CSP is `default-src 'self'` with `connect-src` limited to loopback; 7 runtime dependencies, all local libraries; CI uses first-party actions only; `integrations/omarchy` polls `127.0.0.1` only. Core, harness, and inference stay MIT and telemetry-free by policy; premium conveniences are built alongside and never add reporting to the core.

## Build

- Reproducible, pinned lockfile.
- Code signing is **not in place**: releases are unsigned (Windows SmartScreen and macOS Gatekeeper warn). Signed Windows installers and a notarized macOS DMG are the goal, pending a certificate.
- No auto-update phone-home. Manual check only.
- No Sentry, no PostHog, no analytics.

## Audit

- ~/.eventhorizon/audit.jsonl: timestamp, session, agent, tool, args hash, result, model, cost.
- Git snapshots per session for revert.

## Supply chain

- Only load Agent Skills from trusted local folders (skills/, .harness/skills/, project .ehc/skills).
- Engram packs are checksummed (SHA256). User-pinned files only. No runtime web fetching into context.
- Optional downloads follow the same rule by construction: nothing is fetched unless it is a row of the pinned catalog, the user clicked it, and the bytes match the SHA-256 the source publishes. Archive extraction is flat and name-checked (path traversal entries are refused, never sanitised - `src/server/unzip.ts`), and only `whisper-cli(.exe)`, `whisper.dll` and `ggml*.dll` are kept from the engine archive. Model weights keep the licence of their source (whisper.cpp's ggml conversions, MIT) and are never bundled with the app.
