# WORKLIST — active items (living doc)

Compiled 2026-11-30 from `docs/ROADMAP.md`, `docs/PENDING-SENSOR-3D.md`,
`docs/SENSORS-FERRET.md`, `docs/LINUX-AUDIT.md`, `docs/FRONTIER.md` and the
source tree (which is clean of dangling TODOs — gaps live here, stated).

## Engine & platform

| Item | State | Next |
|---|---|---|
| Engine staging Linux/macOS | **DONE** (`--stage`, pinned b12855, verified live + structurally) | release builds pick it up; CI mac runner exercises darwin pins |
| Engine TTS (`llama-tts`) | binary now ships in staged builds; no TTS GGUF staged | pick a small TTS GGUF, test the engine adapter lane |
| Ferret depth P1 (frame read) | interfaces enumerate; `read()`/`mmap` of packed 10-bit is the open half | implement `Y10 → Z16` reader in the sidecar (R10 sysmem mapping missing in gst) |
| Ferret P0 `depthToSectors()` | specified in `radar.ts`, tests written? — verify + run | build window with commit headroom |
| Ferret P2 sidecar (`ehc-ferret-sidecar`) | not started | depends on P1 frame read |
| macOS keyring proof | pending its own machine | safeStorage probe on a real mac session |

## Harness UX (owner-requested, this pass)

| Item | State | Next |
|---|---|---|
| **Plan mode** (OpenCode-style restricted research mode) | **IN PROGRESS this pass** | see `docs/PLAN-MODE.md` |
| **Conference Room** (multi-agent round table, logged, text-only) | **IN PROGRESS this pass** | see `docs/CONFERENCE-ROOM.md` |
| BYOK key migration from OpenCode | **IN PROGRESS this pass** | sealed via the desktop keychain |

## Sensor bus polish (found in the Linux pass)

- Observation ring is newest-first and small: add a per-kind filter or
  "first N" fetch for boot-time diagnostics.
- Alive checks should key on the LISTENING PORT, never the comm name
  (source builds show `electron`, packaged shows `event-horizon-c`).
- Quit watchdog: a stuck instance holds the single-instance lock and ignores
  SIGTERM; consider a boot-time stale-lock recovery.

## Frontier parallel lane (Mission Control / premium — see docs/FRONTIER.md)

1. `parallel` SOP node (fan-out/join) — reuses durable run records.
2. Orchestrator session-fleet view + lead-agent decomposition.
3. Reviewer pairing (builder ↔ AgentWatch with send-back).
4. A2A agent-card endpoint (opt-in, loopback-only).
5. Per-run rubric scoring persisted to the timeline.
