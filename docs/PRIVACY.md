# Privacy

Event Horizon Code is local only. **Zero telemetry, zero cloud.** No account, no sign-in, no analytics, no crash reporting, no update check, no server of ours. Nothing is collected, and nothing leaves the machine unless you make it leave.

## What stays on this machine

- Session history, chat transcripts, file edits, terminal output, Toolchain Doctor results, speech preferences, engram index, audit log and the optional download folder - all under `~/.eventhorizon/`.
- **Microphone audio.** The microphone is opened only while you are recording, which starts only from a click on the composer's microphone button and ends on the second press, the discard button, the 60-second cap, or when the composer goes away (every path releases it - measured: the audio track reports `ended`). The recording is converted to text **on this machine**: in the app process to a WAV, handed to the local server over loopback, transcribed by whisper.cpp, and the temporary WAV is deleted. It is never stored and never uploaded.
- **Camera.** The camera can only be opened from the camera window, only by pressing Start there, and a red **CAMERA LIVE** indicator is up the whole time; leaving the tab or closing the window ends it - and so does **Stop everything** (the Sensors panel or the status bar), which turns the camera off and halts all sensing until you resume. A frame is turned into a description on this machine by default (the local engine) and is never written to disk. **BYOK Vision sends frames off this computer**: it is off until you tick "Allow BYOK Vision" in that window, it names the provider and endpoint in the consent box, on the button and in an always-on banner, it resets when the window closes, and the app itself refuses to send without it. One audit line per look records the lane and the frame's size - never the picture. **The agent can also look (`camera_look` tool, each use asks for your approval - a look can never be covered by a session grant; the server refuses that, not just the UI), but only while you have the camera on, and only with the engine's vision lane on this computer: nothing the agent does can send a frame off this computer.** The frame is requested from the open camera window, described, and discarded - never stored.
- **Sensor observations.** What a sensor produces (a reading, a lidar sector summary, a camera description) exists only in a small in-memory ring inside the app and is gone when the app closes; nothing is written to disk beyond the audit line that a reading happened. The agent gets one bounded observation per approved call and can never start a source or add a watch.
- **Peripherals you connect are your own trust decision.** A bridge peripheral needs the per-launch token in `~/.eventhorizon/sensors.json` (owner-only; agent tools are refused it). A **stdio sidecar** is a program you name: EHC runs it without a shell and removes its own credentials (`EH_PASS`, the audit log path) from the program's environment, but what that program does on your machine or your network is up to it.
- BYOK keys: sealed through the OS keychain (Electron `safeStorage` - DPAPI on Windows, Keychain on macOS, libsecret/kwallet on Linux) when saved from the desktop app. Where no keychain is reachable (the headless runtime, Linux without a keyring) they are stored in plaintext and the panel labels them `PLAINTEXT`. Never written to git or logged. Verified on Windows and on Linux (GNOME/Wayland); macOS is pending - see `docs/ENCRYPTION.md`.

## What can leave the machine - and only because you asked

| What | Trigger | Destination | What is sent |
|---|---|---|---|
| Model prompts | You send a message with a BYOK model selected | The endpoint you configured | The conversation, with your key. A local engine or Ollama never leaves loopback. |
| Optional download | You click **download** in the Sensory panel | `github.com` or `huggingface.co` (and their download CDN on redirect) | A plain HTTPS GET with the generic User-Agent `event-horizon-code`. No identifier, no version report, no machine details. |
| Install link | You click **install** in the Toolchain Doctor, or a project link in the Sensory panel | The official project site, in your own browser | Whatever that browser normally sends to any site. |
| `websearch` tool | The agent calls it, and you approve (permission `ask`) | `html.duckduckgo.com` | The search query. |
| Camera frame (BYOK Vision) | You tick **Allow BYOK Vision** in the camera window, and press the button | The BYOK provider you picked there | One camera frame and your question. Nothing is sent without that tick, and the app itself refuses to. |
| A bridge peripheral or stdio sidecar you registered | You open the bridge or register the sidecar | Wherever your program connects | EHC itself makes no connection for it. A stdio sidecar runs without EHC's credentials in its environment; what it sends is the program's behavior. |
| TTS BYOK speech endpoint | You configure `tts.byok` (provider, model, voice) | The speech provider you configured | The text being spoken. Configuring it is the consent; each request is audited. |

Until one of those clicks or approvals happens, the app makes **no connection to anything that is not this computer**. There is no "phone home on launch", no version check, no feature-flag fetch. Downloads are optional and never required: the app is fully usable offline, and a sidecar installed by hand is detected the same way.

## What is not collected

- No usage analytics, crash reporting, feature flags, or auto-update pings. Not now, not "anonymously".
- No code, prompts, microphone audio, or file contents are sent anywhere except the model endpoint you chose.

## Optional downloads, precisely

- The only things the app can download are the rows of a fixed catalog (`src/server/sensory-catalog.ts`, generated from the sources' own published metadata): the whisper.cpp engine for Windows (x64, ARM64) and Linux x64, plus eight speech models. There is no way to make it download anything else - the address is checked against an allowlist before the request and on every redirect.
- Every file is checked against the SHA-256 its source publishes. A mismatch deletes the file and installs nothing.
- One at a time, with progress, cancellable, and a stall timeout.
- Each install is recorded in the local audit log (`sensory.fetch`). That log never leaves the machine.

## Updates

Manual check only. There is no updater.

## Network surface

- Local server binds `127.0.0.1` only, random port, per-launch password, Basic auth. The renderer never holds that password; calls go through a main-process proxy.
- Renderer loads no remote content. Content Security Policy (`default-src 'self'`, connections limited to loopback) is declared in `index.html`.
- The only public hosts the app may open or download from are listed in `src/shared/externals.ts`, and that list is the single source for the Doctor's install links and the Sensory downloads.

## Detonation lane

Unclean interactions run in an OS-level sandbox with no network and no credentials: WSL2 namespaces on Windows, bubblewrap on Linux, Seatbelt on macOS (best effort). An optional microVM (`sbx`) exists and is not shipped. Without a backend the tool refuses plainly. See `docs/DETONATION.md`.

## Data retention

All history is under `~/.eventhorizon/` and can be deleted locally at any time. Optional downloads live in `~/.eventhorizon/sensory/` and are plain files - delete them to remove them. Git worktrees are standard git worktrees.
