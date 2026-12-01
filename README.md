# Event Horizon Code

A local-first, desktop coding agent harness: Monaco (VS Code) + a real agent loop, real tools and a bundled inference engine — for people who want a serious coding agent that runs on their own hardware, with no telemetry, no cloud proxy and full operator control.

Ships as an Electron app (Windows, Linux, macOS) with a workbench UI modelled on OpenCode Desktop. No models are bundled: you choose what runs.

---

## What it does

- **Agentic chat with tools, memory and plan control** — `/think:low|medium|high|max` per message, `/plan` for a research-and-planning turn (read-only tools, the answer is a written plan), and a bounded loop (4 steps, budgeted retries, context-overflow recovery).
- **Conference Room** — a round table, not a chat: convene 1–6 seats (bundled engine, Ollama or BYOK) on one topic; blind opening positions, bounded challenge rounds, and a chair-written brief. Text only, one voice at a time, the full transcript logged for review.
- **Real agent tools** — read / write / edit / bash / grep / glob / run tests (`verify`), a JS programmatic tool-caller (`run_js`), exact arithmetic (`calc_verify`), and deterministic emulators (`ti85`, `pyvm`, `rv32`, `z80`, `m6502`, `thumb2`, `dataflow`) via AfterImage.
- **Approvals that reach you** — an `ask` tool shows a card with exactly what will run (the diff, the command, the question) and waits. Approve once or for the session (a revocable grant), or deny. The model can never approve its own work.
- **Bundled inference engine** — the `chonkllama.cpp` sidecar (OpenAI-compatible `/v1`, Vulkan, Chonk Buffer pool); also routes to **Ollama** or any **BYOK OpenAI-compatible** endpoint. Ladder: engine → Ollama → BYOK.
- **Tool calling that works** — llama-server serves 69 canonical Jinja templates (Qwen, DeepSeek, Gemma, GLM, Granite, Llama, Mistral, gpt-oss, …) with automatic family detection, so fine-tuned GGUFs get real tool calls instead of narration.
- **Sessions** — persistent SQLite store, durable instructions (`remember`), conversation compaction, fork/branch a session, checkpoints per turn, hand-off between windows.
- **SOPs** — repeatable workflows (agent nodes + deterministic script nodes + human gates with send-back), adapted from Tencent LoopForge (MIT). Gated by default; automated mode is a preference.
- **Multi-window workbench** — activity bar, tabbed Monaco editor with live LSP hover/diagnostics (TypeScript), a real PTY with tabs, panel pop-outs, resizable splitters, live token streaming, right-click menus, and a Session log manager.
- **Local memory and engram** — workspace memory (`AGENTS.md`, `.harness/memory.md`), AfterImage engram search/register with typed absence.
- **Speech** — speech-to-text in the composer (press the mic, speak, press again; transcribed on your machine by whisper.cpp) and text-to-speech (system voices, the engine's Pocket-TTS, piper, or a BYOK endpoint). The whisper engine and models are an optional, checksum-verified download.
- **Camera and sensors** — a camera window with a vision-model **Look**, and a sensor bus: every source is off until you start it; the agent gets one bounded observation per approved call, never a stream; a **watch** is your standing question on an interval; peripherals connect through a token-gated loopback bridge or as a stdio sidecar you configure; one always-reachable switch (**Stop everything**) ends all sensing. A simulated lidar lets you try it with no hardware.
- **Hardened browser window** — a separate in-memory browser session with no preload, every permission denied, public http(s) only, loopback and private addresses unreachable, downloads cancelled. (The agent cannot drive it yet — browser tools are the next step.)
- **Security-first tool use** — per-tool permission gates (`allow` / `ask` / `deny`), workspace containment, single-use event-stream tickets (the API password never rides in a URL), a detonation lane for unclean inputs, an audit log with rotation and health reporting (`~/.eventhorizon/audit.jsonl`), and no telemetry.
- **One runtime, no forced downloads** — the Electron shell attaches to an existing local runtime or spawns exactly one. A missing model is refused with the command you can run; nothing is pulled over the network unless you click a download.
- **Toolchain Doctor with install links** — probes 73 tools across 31 language packs; every missing one gets an `install` link to its official page. Nothing is installed for you.

## Known issues (stated, not hidden)

- **Windows compositor**: under heavy GPU load a window can present a stale frame; a single click recovers it. Every in-app trigger found by two independent audits is fixed; the machine-level trigger remains under investigation (`docs/GPU.md`).
- **Unsigned builds.** There is no code-signing certificate: Windows SmartScreen and macOS Gatekeeper will warn. macOS needs right-click > Open.
- **Not bundled**: the whisper.cpp speech engine and its models (optional download, or your package manager), the AfterImage engram (imported via subprocess — `docs/ENGRAM_INTEGRATION.md`) and the AgentWatch `aw` CLI. Every absent dependency is stated in the UI rather than faked.
- **The detonation lane needs an OS sandbox backend** — WSL2 namespaces on Windows, bubblewrap on Linux, Seatbelt on macOS. Without one it refuses plainly.
- **Linux and macOS packages ship engine-less** (use your own llama.cpp build, Ollama or BYOK). The packer can now stage a pinned upstream engine for them (`prepare-engine.mjs --stage`, verified on Linux; darwin verified structurally), so the next packaged release can carry one — macOS is still built by CI and untested on a real Mac by the project.
- **3D scanning is not available.** The one scanner tested (Creality CR-Scan Ferret) gates its depth stream behind its vendor's software; its RGB camera works as a camera source. The path to real depth is documented in `docs/PENDING-SENSOR-3D.md`.

## Release

The pipeline is hand-driven and described in [`docs/RELEASE.md`](docs/RELEASE.md): version bump, pre-flight tests, engine staging with SHA-256 verification, a release-candidate checklist, artifact hashing, and the tag/publish template.

**Downloads:** [github.com/XxChonkExX/event-horizon-code/releases](https://github.com/XxChonkExX/event-horizon-code/releases) — current tag `0.0.5b`.

| Platform | Artifacts |
|---|---|
| Windows 10/11 (x64) | NSIS installer + MSI, with the Vulkan inference engine staged and SHA-256 verified |
| Linux x64 | AppImage, deb and rpm, built from the same commit on Ubuntu 26.04 (engine-less; the packer stages a pinned engine on request) |
| macOS (Apple silicon) | unsigned .dmg and .zip built by GitHub CI (engine-less); needs macOS 13 or later |

Every release ships a SHA-256 sheet per platform. The binaries are unsigned, so verify before running.

## Requirements

- **Node.js 22.12+** (Electron 45, npm packages)
- **Windows 10/11, Linux, or macOS 13+** (prebuilt `node-pty` and engine templates included; the inference engine binary is machine-specific — see [Engine setup](#engine-setup))
- A model: a **GGUF** for the bundled engine, or **Ollama**, or a **BYOK** OpenAI-compatible endpoint
- Optional: **Python 3.8+** (AfterImage engram, TI-85 verification), **Ollama**, **ripgrep / fd** (JS fallbacks are built in if absent)

## Zero telemetry · zero cloud · downloads only when you click

The inference stack is yours. EHC **never downloads a model, copies weights or installs a dependency on its own** — if a model tag is missing, EHC tells you and stops (Ollama's implicit auto-pull is blocked in the model router). The only things it can download are the speech engine and language models offered in the Sensory panel, and only when you click **download**: official sources, exact size and SHA-256 pinned, verified before anything is installed. Every other missing tool gets a link to its official install page. Details: [Speech](#speech-voice-input-and-text-to-speech) and [`docs/PRIVACY.md`](docs/PRIVACY.md).

No Ollama? You don't need it. The model ladder works without it on every platform:

1. **Bundled engine** — llama.cpp's `llama-server` (the chonkllama fork, Vulkan/Chonk pool on Windows) speaking the OpenAI dialect on a local port. The binary is staged per machine (`scripts/prepare-engine.mjs`); on Linux/macOS a platform `llama-server` build takes its place.
2. **Your own llama.cpp** — point `engine.binaryPath` in `.harness/config.json` at any `llama-server` you built.
3. **BYOK** — any OpenAI-compatible endpoint: a self-hosted `llama-server`, LM Studio, vLLM, llamafile.

The longer-term plan — durable Agent Runs, Mission Control, independent review agents, the evaluation lab — lives in [`docs/ROADMAP.md`](docs/ROADMAP.md), with implemented / in-progress status marked per item.

## Quick start

```bash
git clone https://github.com/XxChonkExX/event-horizon-code.git
cd event-horizon-code
npm install
electron_dev=1 npm run dev    # Windows PowerShell: $env:EH_PASS="dev123"; npm run dev
```

First run: Electron opens the workbench. Pick a model (see below) and say *"summarise what this repository is"* — the agent inspects the workspace itself.

**Desktop / Start Menu shortcuts (Windows):** `npm run desktop:install` creates both (`--uninstall` removes them).

**Headless runtime (scripts / CI):**

```bash
EH_PASS=dev123 npm run serve    # http://127.0.0.1:4126, Basic auth eventhorizon:dev123
curl -u eventhorizon:dev123 http://127.0.0.1:4126/global/health
```

**Tests:** `npm test` — 25 stages, all offline (about 770 checks), ending in an end-to-end smoke against a fresh headless server.

## Engine setup

The bundled engine is **chonkllama.cpp** (an MIT-licensed, Vulkan-accelerated fork of llama.cpp with a Chonk Buffer GPU memory pool). It is **not** bundled as a binary here; you bring a build or point EHC at one:

1. **Machine-specific binary**: `.harness/config.json → engine.binaryPath`
2. **Packaged binaries** (SHA-pinned, for installers): dropped into `resources/engine/`
3. **Staged from upstream** (Linux/macOS): `node scripts/prepare-engine.mjs --stage linux-x64|darwin-arm64|darwin-x64` — pinned release build, SHA-256 verified, only the server and its libraries kept
4. **Env override:** `EH_ENGINE_BIN=/path/to/llama-server`

Everything else is automatic: `GET /api/engine/models` scans `~/.eventhorizon/models`, `./models` and config-added dirs for GGUFs; `POST /api/engine/start` loads one with `--jinja` (required for tool calling) and `-c 8192` (context kept small so it coexists with other GPU work); a vision model is paired by passing `mmprojPath`. `GET /api/engine/templates` auto-detects the model family and supplies the matching tool-capable chat template.

**Ollama lane:** `ollama serve`, then models appear in the picker; capabilities are probed live via `POST /api/show` and shown as badges.

**BYOK:** save it in the app under **Models → BYOK secrets**: base URL, API key and the model the agent should use. The key is sealed with the OS keychain (Electron `safeStorage`: DPAPI on Windows, Keychain on macOS, libsecret/kwallet on Linux) and written to `.harness/secrets.json` (gitignored) as `enc1:<ciphertext>`. The provider then appears in the composer's model picker as `byok:<provider>`. **test** fires one 1-token completion through the same call the agent makes; the panel shows each provider's endpoint and storage state; **Encrypt stored keys** seals hand-written plaintext keys behind a plaintext backup it offers first. The file can also be edited by hand — plaintext, which is also what a headless runtime (`npm run serve`) can use, since it cannot reach a keychain and says so:

```json
{ "openai": { "baseUrl": "https://api.openai.com/v1", "apiKey": "sk-...", "model": "gpt-4o-mini" } }
```

Verified end to end on Windows; the Linux keyring proof is verified natively on GNOME/Wayland; macOS is pending — see `docs/ENCRYPTION.md`.

## Speech: voice input and text-to-speech

**Voice input.** Press the microphone button in the composer, speak, press it again. The text is inserted into the composer for you to edit — it is never sent on its own. While recording you get a live level meter, a clock and a discard button; recording stops by itself after 60 s. More than one input? The picker next to the button chooses and remembers it.

It needs two pieces, and **neither is bundled**: the `whisper-cli` engine and a language model. Three ways to get them, none required for anything else in the app:

1. **Optional download** (Windows x64 / ARM64, Linux x64) — Sensory panel → **download**. The engine comes from the official whisper.cpp release, the models from the project's own repository. Each is pinned to its exact size and published SHA-256 and verified before it is installed; one at a time, with progress and cancel. `Small - English` is the recommended model for English; multilingual models cover about 100 languages. Nothing is downloaded until you click, and no request is made before that.
2. **Your package manager or build** — `brew install whisper-cpp`, `pacman -S whisper.cpp`, or built from source. `whisper-cli` on `PATH` is found automatically.
3. **By hand** — drop `whisper-cli` / `whisper-cli.exe` and any `ggml-*.bin` into `~/.eventhorizon/sensory/`, or point `.harness/config.json → sensory.stt.{bin,model,language}` at them.

**Text-to-speech.** A **speak** button on every reply and a voice picker under **options**: the OS voices on Windows, the engine's own TTS on Linux/macOS/ARM, piper as an optional sidecar, or a BYOK speech endpoint you configure.

## Camera and sensors

**Camera window** (Sensory panel → **open camera window**). It is the only place the camera can be opened, it is off until you start it, and a red indicator shows while it is live. **Look** sends one frame to a vision model — the bundled engine's vision lane (verified with a real camera) or your local **Ollama** models. **BYOK Vision** — sending frames to your own provider — stays off until you tick an explicit consent that names the endpoint, lasts only while the window is open, and is enforced by the app itself, not just the button. A Presence tab shows a simple 2D agent face, or an image or GIF you choose. The agent can ask to look too (`camera_look`, each use asks for your approval) — only while you have the camera on, and only with the model on your machine.

**Sensors** (Sensors panel; [`docs/SENSORS.md`](docs/SENSORS.md)). The sensor bus: every source is off until you start it; the agent gets one bounded observation per approved call (`sensor_observe`), never a stream; a **watch** is your standing question on an interval; the **Radar** view draws a planar lidar scan and states the nearest obstacle in words (verified with the built-in simulated source — no physical lidar has been tested). Peripherals connect two ways: a token-gated loopback bridge, or a **stdio sidecar** — a program you configure that emits JSON Lines, which EHC runs without a shell and without EHC's own credentials in its environment. One always-reachable switch — **Stop everything**, in the panel and in the status bar — ends every sensor, every watch, the bridge and the camera, and nothing observes until you resume.

## Security and privacy posture

- **No telemetry, no analytics, no cloud proxy, no update check.** Traffic leaves this machine only for endpoints you configure (Ollama on localhost, BYOK, or none), for an optional download you click (github.com / huggingface.co, checksum-verified), for an install link you click (opened in your own browser), or for the `websearch` tool you approve.
- **Microphone only while you record; camera only in the camera window.** Audio is transcribed on this machine by whisper.cpp and is never stored or uploaded. The app's own windows keep Electron's default permissions (so clipboard copy and terminal paste work); the camera is refused to every page except the camera window you open, and screen capture is refused everywhere.
- Local server binds `127.0.0.1` with Basic auth; the Electron shell attaches to an existing runtime (or spawns exactly one) and logs the port. The **renderer never receives the API password** — JSON calls go through a main-process proxy, streams use single-use tickets. User keys live in `.harness/secrets.json` (gitignored), sealed with the OS keychain when saved from the app.
- **Permission gate** on every tool: `allow` / `ask` / `deny` in `.harness/config.json` (`permissions`). `edit` / `write` / `bash` default to `ask` — and `ask` reaches you: an approval card shows exactly what will run (the diff for an edit, the command for a shell call), you approve once or for the session (a revocable, in-memory grant), or deny. Tools that sense (`camera_look`, `sensor_observe`) ask on every use by policy — the server refuses to let a grant cover them. The composer's **auto-approve tools** toggle remains the unattended option, shown as a warning flag while on.
- **Workspace path jail** — tools cannot write outside the workspace; credential files (`.harness/secrets.json`, `.env`, the runtime descriptor) are never agent-readable or agent-writable.
- **Detonation lane** — untrusted code (`run_js` with `tier=execute|redteam`) runs inside per-platform OS-level sandboxes: WSL2 namespaces (Windows), bubblewrap (Linux), Seatbelt (macOS, best-effort). Host-drive detachment, network isolation and process-tree termination are verified per run, with honest failure when any cannot be verified (`docs/DETONATION.md`). Without a backend the tool refuses plainly, never a silent host fallback.
- Every tool call, model call, escalation and context recovery is appended to `~/.eventhorizon/audit.jsonl`.

## Multi-window agents and SOPs

- **`/think:low|medium|high|max`** per message; per-session reasoning slider; per-profile defaults.
- **SOPs** (`.harness/sops/*.json`) — repeatable multi-step workflows: agent nodes, deterministic `script` nodes, and **human-gate nodes** that pause for review with *approve* / *send back* semantics (adapted from Tencent LoopForge, MIT). Run with `POST /api/sops/<name>/run`. A run can be **gated** (human gates pause) or **automated** (gates auto-approve, for unattended scheduled work) — set per run or in `.harness/config.json → sop.defaultMode`.
- **Fork a session** from any checkpoint and open the branch in a new window — two agent approaches, one untouched original.
- Sessions, memory, profiles and checkpoints persist in SQLite (`~/.eventhorizon/data.db`).

## Engram (AfterImage)

Local, deterministic knowledge store — no vector DB, no embeddings, no network. A pinned corpus is indexed from local files. Gives typed-absence answers (*"NO RECORDS, do not guess"*) and TI-85-verified arithmetic. See `docs/ENGRAM_INTEGRATION.md`. You bring the corpus; EHC imports it, it never ships a corpus.

## Attribution

This project borrows with gratitude and full attribution (see **NOTICE.md**):

- **Microsoft VS Code / Monaco** (MIT) — the editor component.
- **OpenCode** (MIT) — client/server agent loop shape, session model, permission model.
- **llama.cpp / chonkllama.cpp** (MIT/MIT) — bundled engine + 69 canonical chat templates.
- **AfterImage-Engram** (MIT, XxChonkExX) — typed absence, deterministic machines, TI-85 verifier.
- **LoopForge** (MIT, Tencent) — SOP workflow model (agent/script/gate nodes).
- **Electron** (MIT), **SolidJS** (MIT), **whisper.cpp** (MIT), **Piper** (MIT), plus model-family templates from their authors.

Model weights are never bundled or shipped; community models you choose yourself remain under their licenses.

## License, trademark and commercial artifacts

MIT © 2026 XxChonkExX / Event Horizon Code contributors. The core workbench, agent loop, tools, SOPs, MCP, LSP and assurance features stay free and open — all current features are core, not artificially held back.

**Trademark:** "Event Horizon Code" and its logo are trademarks of XxChonkExX. The MIT license grants no trademark rights; forks may not use the name or logo to imply endorsement or to rebrand a resold copy. (Registration pending.)

**Commercial artifacts** (sold separately, not required to use the core): signed/notarized installers with auto-update, team policy and audit aggregation, priority support. Contributions to the core stay under MIT.

Roadmap and UI/UX notes: [`docs/ROADMAP.md`](docs/ROADMAP.md) and [`docs/UIUX-AUDIT.md`](docs/UIUX-AUDIT.md).

---

Status: **v0.0.5b (alpha)**. Windows (NSIS/MSI, Vulkan engine), Linux (AppImage/deb/rpm, engine-less) and macOS (unsigned arm64 dmg/zip via CI, engine-less) are packaged; the packer can now stage a pinned engine for Linux/macOS on request. Rough edges, deferrals and the active worklist are documented in `docs/` (`docs/WORKLIST.md` is the running list); please file issues.
