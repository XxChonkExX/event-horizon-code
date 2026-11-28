# Sensor sidecars: the contract

A **stdio sidecar** is a program **you** configure that becomes a source on the sensor bus (`src/server/sensorBus.ts`, `registerStdioSource`). It is how an external tool joins without a bespoke route or a native module: a Linux depth-camera reader, a robot telemetry daemon, a printer-camera bridge. This page is the whole contract. The tests in `scripts/test-sensorbus.ts` (section 9) are the executable version of it.

## Who does what

| The app | The sidecar | The model |
|---|---|---|
| Registers, spawns (no shell), caps, records, stops | Prints JSON Lines on stdout | **Can only observe** a live sidecar (`sensor_observe`, which asks every time) |

The model has **no tool** to register, start, configure or stop a sidecar. Registration is an operator route.

## Register and remove

```
POST   /api/sensors/stdio        { "id": "ferret", "label": "Ferret depth", "command": "/opt/ehc/ehc-ferret-sidecar", "args": ["--rate", "10"], "cwd": "/tmp", "desc": "..." }
DELETE /api/sensors/stdio/ferret
```

- `id`: `[a-z0-9][a-z0-9_-]{0,39}`, unique, and **refused while the sensors are halted** (`POST /api/sensors/resume` lifts a halt).
- `command` is an executable path or a name on `PATH`; `args` is an **argv array** (up to 24), never a shell string. `cwd` must exist if given.
- Registering starts the process at once. Removing stops it and unregisters the source.

## How it is run

- Spawned **without a shell**, stdin closed, stdout and stderr piped.
- Its environment is the app's, **minus `EH_PASS` and `EH_AUDIT_LOG`** (the runtime API password and the audit log path never reach a sidecar).
- Stop (per source, or **Stop everything**) ends the process; the source then reads `off`. A failed spawn reads `error`. Nothing is auto-restarted.

## What it prints

One JSON object per line on stdout:

```json
{"kind": "laserscan", "payload": {"sectors": [3.1, 3.0, 0.5], "rangeM": 5, "resolutionDeg": 10}, "ref": "frame-000123"}
```

- `kind`: up to 40 characters (defaults to `observation`).
- `payload`: text or small JSON. **64 KB cap per observation** - a larger payload is replaced by a note saying so. Never send a frame or a point cloud: write it to a file and send the path in `ref` (up to 512 characters).
- **Rate: 20 lines per second.** A sidecar that exceeds it is stopped. A 30 fps camera therefore downsamples - for example a `laserscan` 10 times a second, `depth` and `imu` less often.
- **Line cap: 256 KB.** Longer lines are dropped.
- A line that is not JSON is dropped and audited.
- stderr is kept (the last 2 KB) and put in the audit line when the process exits. Use it for humans, not for data.

### Kinds the app understands

| `kind` | payload | Where it shows |
|---|---|---|
| `laserscan` | `{ sectors: number[], rangeM: number, resolutionDeg: number }` - metres per angular sector, **sector 0 straight ahead, clockwise** | the Radar view, and the sentence "nearest X m to the right (...)" - the same nearest obstacle in both (`src/shared/radar.ts`) |
| `reading` | any small value | recent observations, watches |
| `look` | `{ text: string }` | a description, as the camera produces |
| `depth` *(proposed, for the Ferret reader)* | `{ nearestM, bearingDeg, validPct, width, height }` | a one-line statement of the nearest point |
| `imu` *(proposed)* | `{ ax, ay, az, gx, gy, gz }` | orientation and motion |

Unknown kinds are stored and shown like `reading`.

## How it is read

- Every line becomes one bounded `Observation` in the in-memory ring (retention none).
- Observing the source (`POST /api/sensors/:id/observe`, or the agent's `sensor_observe`) returns the **latest** payload - or `null` before the first line.
- A watch (`POST /api/sensors/:id/watch`) re-reads it on an interval and can filter on words in the text.

## A reference sidecar

Saves as `scan.cjs`; registers with `command: "node", args: ["scan.cjs"]`. It is the same shape the tests use.

```js
// Prints a planar scan 5 times a second, forever. Stop everything ends it.
let phase = 0;
setInterval(() => {
  const sectors = Array.from({ length: 36 }, (_, i) => Math.round((3 + 2 * Math.sin(phase + (i / 36) * 2 * Math.PI)) * 100) / 100);
  phase += 0.15;
  process.stdout.write(JSON.stringify({ kind: "laserscan", payload: { sectors, rangeM: 5, resolutionDeg: 10 } }) + "\n");
}, 200);
```

## Rules a sidecar author keeps

1. Stay under 20 lines a second in total, and under 64 KB per line.
2. Emit conclusions, not raw data. A nearest distance and bearing is an observation; a depth image is a file plus a `ref`.
3. State invalid data explicitly - a missing reading is never reported as a far one.
4. Expect to be killed. Write partial files to a temporary name and rename when complete.
5. A sidecar is the owner's trust decision: the app gives it no credentials, but it runs with the owner's privileges and can use the network.
