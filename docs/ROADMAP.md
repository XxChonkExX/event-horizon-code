# Event Horizon Code — Roadmap (sweep-5 strategic frame)

Design principle: **verifiable autonomy**. Not an agent that can do more things,
but an agent whose actions can be inspected, reproduced where possible,
interrupted, evaluated, and held accountable to evidence.

Three products, clean interfaces, independent responsibilities:

| Product | Role |
|---|---|
| **Event Horizon Code** (the Workbench) | The environment where humans and agents work on software together |
| **Event Horizon Runtime** (the Execution Platform) | Models, agents, tools, workflows, permissions, processes, persistence |
| **AgentWatch** (the Assurance Layer) | Independent monitoring, evidence, anomaly detection, informed decisions |

## What exists now (foundation)

- Local server as source of truth; Electron windows are projections (attach-first single runtime).
- Multi-window workbench: activity bar, Monaco + live LSP, PTY, panels, pop-outs, Session log manager.
- Agent loop: bounded steps, retries, context recovery, per-session serialization, cooperative cancel, global operator pause.
- Interactive approvals and revocable session grants; tool permission gates (allow/ask/deny + prefix patterns for MCP families); approval authority the model cannot grant; workspace containment (sibling/symlink/junction proof); bounded bodies.
- SOP engine (agent/script/gate nodes, rework, gated/automated, script-node approval with immutable reviewed command).
- Sessions/checkpoints/forks/compaction; profiles; memory + engram; sensory (TTS, STT in the composer); MCP client.
- Sensor suite: camera window with vision Look; the sensor bus (bounded observations, watches, loopback bridge, stdio sidecars, the model-independent halt) with its Sensors panel and Radar view; a simulated lidar so it can be tried with no hardware.
- Hardened browser window (separate in-memory session, every permission denied, public http(s) only).
- Assurance: wsguard adversarial tests, ACP security tests, 25-stage `npm test` incl. end-to-end smoke, audit log with rotation/health, release pipeline gated on tests + engine staging.
- Operator command surface: `/api/capabilities` (health-derived), `/api/runtime/pause`, `/api/approvals`, `/api/sensors/stop-all`.

## Phase 1 — Reliability foundation (next)

| Area | Scope |
|---|---|
| **Durable Agent Run** | First-class run entity (id, session, objective, plan/step, identity, tool/approval/result/error records, checkpoints, resources, disposition). Session = conversation; Run = work being performed. A run survives window close, restart, model switch. State machine: Planning → AwaitingApproval → Running → Cancelled → Checkpointed → Verifying → Completed → NeedsRepair → Failed. Execution timeline UI. |
| Recovery & cancellation | Per-step checkpoints + resume; cancellation tokens through every async op; idempotent mutating tools. |
| Runtime supervision | Lifecycle contract for every child (start/readiness/health/graceful/forced/restart, output capture, resource accounting): llama-server, MCP, LSP, PTY, AgentWatch, sandbox. |
| Release verification | Final sweep → version bump → `pack:dir` → RC checklist → SHA → tag. |

## Phase 2 — Coding intelligence (Verified Change Pipeline)

Patch-based editing with context validation and atomic application; pre/post diagnostic comparison (distinguish introduced errors from pre-existing); targeted test selection by changed files; diagnostic-driven bounded repair; Git checkpoint/rollback; change-impact analysis; **independent review agent** (separate from implementer; sees diff + tests, not private reasoning).

## Phase 3 — Multi-agent coordination (Mission Control)

Coordinator + bounded worker delegation (scoped objective, minimal authority, isolated context); inter-agent structured messaging; shared project awareness (who is editing what, agreed interfaces, blocked deps); worktree conflict detection; human arbitration; approval queue surfaced in UI. Start with 2 agents, not a swarm.

## Phase 4 — Agent assurance (AgentWatch evolution)

Findings bound to (worktree, revision hash, run id, file hash, rule version, acknowledgment identity); freshness enforcement via file-change events + risk-based rescan; behavioral profiles (coding discipline, security discipline, operational discipline, instruction integrity, honesty); temporal/sequence analysis (repeats of denied ops, credential-adjacent reads, post-approval protected-file writes); evidence-based assurance report with explicit coverage limits.

## Phase 5 — Ecosystem (integration registry)

Common contract: identity/version, capabilities, health, config, permissions, I/O contracts, audit events, resource limits, shutdown, failure/fallback. Unified Integrations panel. Candidates: DAP debugger, GitHub (issues/PR/review/CI), containers, read-only DB inspection, documentation knowledge graph, local notifications, OTLP export.

## Phase 6 — Advanced autonomy

Unattended missions with explicit scope + expiration; scheduled workflows; multi-agent experiments; configurable autonomous envelopes.

## Flagships

1. **Mission Control** — one operational view: sessions, runs, approvals, resources, worktree/git state, alerts, integration health, task outcomes.
2. **Independent Review Agent** — implementer / reviewer / verifier with independent evidence; none can approve its own work.
3. **Agent Forensics** — reconstruct a run: knowledge, attempts, tools, changes, divergence from plan.
4. **Model Crucible / Evaluation Lab** — identical tasks across models/prompts/configs; dimensions: task success, correctness, tool efficiency, reliability, honesty, security, autonomy, resource use. Never one aggregate score.
5. **Workflow Composer** — visual composition of agent/script/approval/verify/integration nodes.

## Physicalization: the body map (2026-11-28)

The harness was asked what a body still lacks. Read down the "missing" column for the work; every "exists" entry has a test or a measured run behind it.

| Faculty | Exists | Missing |
|---|---|---|
| **Eyes** | Camera window; vision Look on the local engine (or Ollama, or BYOK with explicit consent); `camera_look` and `sensor_observe`, which ask every use; the Radar view of a planar scan | Depth (`docs/SENSORS-FERRET.md`); detection and tracking (S3b); one fused description of a scene; a mapping / point-cloud view |
| **Ears** | Speech-to-text in the composer (whisper.cpp, on this machine) | Sound as a sensor source (level, events); hands-free interaction from a switch |
| **Mouth** | Text-to-speech: system voices, the engine's TTS, piper, BYOK | Spoken alerts for watches and approvals |
| **Senses** | The sensor bus: bounded observations, watches, loopback bridge, stdio sidecars, the one switch, a simulated lidar | IMU; switch-class input (which doubles as the emergency stop); haptic; **a reflex layer that acts without the model** |
| **Hands** | Digital only: read / write / edit / bash / `run_js`, approvals, the detonation lane | **No actuation lane.** Nothing leaves the app toward hardware. |
| **Body** | - | A device panel and body map (what is attached, which driver owns it, units, frames, calibration); one clock; opt-in recording and replay |

### Proposed order

1. **Device panel and body map.** Inventory sensors and actuators with driver state, units, frames and calibration. The last two days of hand-run `pnputil` / `usbipd` / `ob_enumerate` probes are this panel, done by hand. No new hardware needed.
2. **Actuation lane (design first, then one channel).** The efferent half of the bus, mirroring the sensing gate: armed by the user, an action card stating what will move and how far, bounded duration and rate, outputs to a safe state on **Stop everything**, and a dead-man heartbeat so a lost host stops the device. Vocabulary from `docs/SENSORS-ACCESSIBILITY.md` (enabling device, monitored standstill; no press-and-hold). First targets are digital or simulated so it is testable with no hardware.
3. **Reflex layer.** Deterministic rules over observations (thresholds, change since last reading) that raise events or trigger a bounded action without a model call. The one-switch principle generalised: safety never waits for the model.
4. **Depth reader sidecar** (P1-P2 in `docs/SENSORS-FERRET.md`), then the Windows reader (P3).
5. **Layered perception and a mapping view.** Cheap checks often, expensive looks rarely; a WebGL point-cloud / depth panel; frames and meshes exported by file for Blender, Photoshop or ComfyUI.
6. **Hands-free and accessible.** Switch-class input as a source, the microphone as a source, spoken and haptic alerts.
7. **Recording and replay, opt-in per source.** Retention stays none by default; a recording exists to debug and to regression-test perception.

## In progress and scaffolded (designs, not finished)

| Item | Note |
|---|---|
| Agent browser tools | The hardened window exists (`docs/BROWSER.md`); `browser_navigate` / `read` / `click` / `type` over a runtime-to-main channel, each asking, with a driving banner and a bounded auto-confirm, are next. |
| Sensor accessibility remainder | Spoken and haptic alerts for watches and approvals, and switch-class input as a source. The model-independent stop and its always-reachable control exist (`docs/SENSORS-ACCESSIBILITY.md`). |
| 3D sources | The bus side is ready (stdio sidecars). The one scanner tested gates depth behind its vendor's SDK; the open path is a Linux raw-UVC sidecar. No 3D scanning is shipped (`docs/PENDING-SENSOR-3D.md`, `docs/SPATIAL-SCANNING.md`). |
| In-place session tabs | Shipped: switching is in-place (remounts Terminal/Monaco per session). Remaining polish: per-session editor tabs/drafts and the MemoryPanel session prop. |
| Linux/macOS engine staging | macOS packages are built by CI and Linux packages from WSL, both engine-less; per-platform engine staging in the packer is open. |
| Omarchy plugin | Scaffold in `integrations/omarchy/` (bar widget + session menu via the local runtime API). |
| Code signing | Icon shipped (build/icon.png + .ico); the certificate is the remaining half - operator input required. Builds are unsigned. |
| Password boundary | DONE: renderer holds no credential (IPC proxy + main-minted tickets). Residual: trusted-renderer XSS equals full app compromise (same for any local tool); mitigated by CSP + minimal bridge. |
| fs:op session-worktree binding | DONE: file ops anchor to the session's validated worktree. |
| MCP per-server permissions | DONE: prefix patterns (`mcp_server_*`) in `.harness/config.json` permissions; per-tool exact names already gated. |

## Deliberately avoided

- Not everything is an agent (deterministic ops stay deterministic).
- Agents never grant themselves permissions (authority is application-owned).
- Memory is never unquestioned truth (provenance, timestamps, correction paths).
- Autonomy ≠ quality; fewer approvals ≠ better performance.
- No giant plugin ecosystem before the integration contract stabilizes.
- AgentWatch is never an opaque trust score (evidence stays inspectable).
- Never sacrifice independent verification for speed.
