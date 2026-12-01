# Creality CR-Scan Ferret → depth for the sensor suite (public plan)

**Status: planned. Nothing in the depth path is implemented.** Written 2026-11-28 from measured evidence; every claim below says how it is known. Owner's goal: unlock the Ferret's depth in public, for a robotics visual sensor suite (depth + RGB + IMU), with 3D scanning as a later use of the same stream.

Companion documents: `docs/SENSORS.md` (the bus), `docs/SENSOR-SIDECARS.md` (the contract a reader must speak), `docs/PENDING-SENSOR-3D.md` (the log so far), `docs/SPATIAL-SCANNING.md` (the research).

## 1. It is not a missing driver

- The device streams depth over **standard UVC**. On Linux the stock `uvcvideo` driver delivers it; no driver is written or installed by anyone ([tribuutscan], measured on the Ferret Pro; **untested on the original Ferret**).
- What refuses it is **software**: Orbbec's SDK gates the depth pipeline for this product. Orbbec's own maintainer closed the request with *"This device is not supported by this SDK. It uses a dedicated SDK and is intended to be used together with the CR-Scan application."* ([orbbec/OrbbecSDK_v2#136]).
- On Windows, `usbvideo` binds all three camera interfaces, but the packed depth format is not exposed to applications; Chromium's camera API times out on the depth and IR interfaces ([measured here, 2026-11-27]).
- **Therefore the public work is to write a reader**, not to patch a vendor binary. An open-source reader already exists for Linux ([tribuutscan], MIT).

[tribuutscan]: https://github.com/gegirti/tribuutscan
[orbbec/OrbbecSDK_v2#136]: https://github.com/orbbec/OrbbecSDK_v2/issues/136

## 2. What is established

| Fact | How known |
|---|---|
| `USB 2bc5:069c`, Orbbec vendor ID, strings "Creality" / "CR-Scan Ferret"; serial `BC6EB43004M` on the unit tested | `Get-PnpDevice`, `ob_enumerate` (measured) |
| Interfaces: depth (1.0), IR (1.2), colour (1.4), plus metadata nodes and an IMU HID ("CR-Scan FerretIMU") | [tribuutscan]; Windows PnP (measured) |
| Depth: 1280x800, packed 10-bit (`Y10`, 4 px / 5 bytes, MSB-first, values 1..1023, nearer = larger, 0 = invalid); a 14-bit variant (`Y14`, 4 px / 7 bytes) that `uvcvideo` drops | [tribuutscan] |
| Depth range: about 15-33 cm (close mode) and 20-72 cm (long mode); 8 vendor modes switched over a UVC extension-unit command channel | [tribuutscan] |
| **Active stereo, not a lidar**: two IR cameras 75 mm apart plus an IR projector that switches on with the IR stream | [tribuutscan] |
| Colour works as an ordinary camera on Windows (640x480 and 1280x720 captured) and the bundled engine's vision lane describes its frames accurately | measured here |
| Colour, IR and IMU are reachable through a patched Orbbec SDK v2 (PID added); **depth is not** | [orbbec/OrbbecSDK_v2#136] and our own build (same result) |
| Stock Orbbec SDK v1.10.37 and v2.10.6 do not enumerate the device | measured here |
| Up to 30 fps for all three streams together, on Linux | [tribuutscan] |
| **The original Ferret enumerates the same interfaces on stock Linux**: depth as 10-bit Greyscale, IR as 8-bit Greyscale, colour as MJPEG, 1280x800 at 15 fps. **Frames were not yet consumed** - the GStreamer build on that box is DMABuf-only | Linux box, 2026-11-30 (`docs/LINUX-AUDIT.md`, Addendum 2; survey and capture fixtures in `scripts/fixtures/`) |

## 3. Licensing boundary (decided by the owner, 2026-11-28)

| In the public project | Not in the public project |
|---|---|
| Our own code: a raw-UVC reader, a sidecar, bus sources, tests | Disassembling or patching CrealityScan or Creality's dedicated SDK binaries |
| Modifying **Orbbec SDK v2 sources** (MIT): the `PID_069C` patch is 4 files | Anything that needs a vendor binary to be modified to work |
| Using [tribuutscan] (MIT) as a reference or a library | Shipping vendor binaries or firmware |
| Using the vendor command channel as documented by open-source work | |

If a goal can only be reached by the right-hand column, it is out of scope here and belongs to a private investigation.

## 4. What it is for (owner's scope, 2026-11-28 - not limited to one use)

Close-range depth (15-72 cm) with an IMU is **near-range 3D vision**. It is not a navigation sensor and not a lidar, but that is the wrong test; the uses the owner named:

- **A robot's eyes, or a second pair of eyes.** A fixed depth head on an arm or a mobile base: "is the surface in front clear", "where is the nearest point", approach detection, object hand-off.
- **A detail enhancer for fine motor work.** Depth added to the vision model's view, so close-in tasks (placement, alignment, insertion) get range and relief that a 2D picture cannot state. The model reads a fused description, not the depth image.
- **A live map in a window.** A point-cloud or depth view that updates as the scanner moves (the app's renderer already has WebGL2; this is a panel, not a new runtime).
- **A feed for other tools.** Frames, depth maps and meshes written to files (`ref` in the observation) for Blender, Photoshop, ComfyUI or any watcher; and, the other way, a local ComfyUI reached as a tool over its HTTP API, gated like any other tool.
- **A vision tree the model can reason over and act on.** Cheap checks run often (distance thresholds, motion, change since the last look) and describe; expensive looks (a vision model) run rarely and ask. See the reflex layer in `docs/ROADMAP.md`.

The first observation to build is the same for all of them: the **derived planar projection** the Radar view already draws (nearest depth per bearing). A full depth frame is too large for an `Observation` and goes to a file with the observation carrying a `ref`.

## 5. Plan

| Phase | What | Needs | Exit criterion |
|---|---|---|---|
| **P0 - ready now** | `depthToSectors()` in `src/shared/radar.ts` (depth image -> `laserscan` sectors) with tests; the sidecar contract (`docs/SENSOR-SIDECARS.md`) | a build window on a machine with commit headroom; **not yet run** | tests green; a synthetic depth image projects to the right sectors |
| **P1 - confirm** | On the Linux box: `lsusb`, `/dev/video*`, then `tribuutscan` on **this** unit | the Ferret, the Linux box | depth, IR and colour **frames** stream on the original Ferret (documented only for the Pro). **Half done, 2026-11-30:** the interfaces and formats enumerate on stock Linux (`scripts/fixtures/v4l2survey.py`); reading frames with `read()` or `mmap` and confirming the packed 10-bit layout is the open half |
| **P2 - reader sidecar** | `ehc-ferret-sidecar` (Linux): raw UVC capture -> JSON Lines at <= 20 lines/s: `laserscan` (sectors), `depth` (nearest, bearing, valid %), `imu`; full frames to a file with a `ref` | P1 | registers through `POST /api/sensors/stdio`, shows on the Radar view, `sensor_observe` returns it, **Stop everything** ends the process |
| **P3 - Windows** | A native Windows reader for the same stream (plumbing sketch below). Not started. | a paused-training window for anything that boots WSL | a stated result, positive or negative |
| **P4 - robotics use** | ROS 2 bridge over `ehc-bridge/1`; watches such as "obstacle closer than 20 cm"; accessibility lens (one switch, spoken alerts) | P2 | a watch fires on a real obstacle and the one switch ends it |

### P3 plumbing sketch (Windows) - to be worked out, not yet tried

The device is the same on Windows; only the access path differs. `usbvideo` owns all three camera interfaces and does not hand the packed depth format to applications (Chromium's camera API times out on it). Three candidates, most to least promising:

1. **Take the depth interface away from `usbvideo` and read it directly** with WinUSB or libusb: send the UVC probe/commit on the control endpoint, read bulk payloads, unpack `Y10`/`Y14` exactly as the Linux reader does over usbfs. Same logic, portable; needs a driver swap for that one interface (reversible), and colour + IR can stay on `usbvideo`.
2. **Media Foundation on the depth interface**, if Windows lists the packed format for it at all. Unverified; the Linux note that common camera applications cannot negotiate the format suggests it may not.
3. **Orbbec's sensor driver plus our `PID_069C` patch** - today colour and IR only; depth is gated in the SDK. Useful for comparison, not a path to depth as it stands.

Vendor commands (range mode, exposure) go through the UVC extension unit on the depth interface; on Windows that is reached through the kernel-streaming property interface.

### P0 specified (implement when a build window exists)

```ts
// src/shared/radar.ts  (pure; no DOM, no Node)
export type DepthToSectorsOptions = { rangeM?: number; sectorCount?: number; horizontalFovDeg?: number };
export function depthToSectors(depth: ArrayLike<number>, width: number, height: number, opts?: DepthToSectorsOptions):
  { sectors: number[]; rangeM: number; resolutionDeg: number; coverage: number[] };
```

- `depth[i * width + j]` is metres. Invalid = `0`, negative, `NaN` or `Infinity`.
- Column `j` covers bearing `((j + 0.5) / width - 0.5) * fov` degrees (right positive). Sector = `floor(bearing / resolution)` with sector 0 straight ahead, clockwise - the bus's `laserscan` convention.
- A sector's value is the **nearest** valid pixel in it; a sector with no valid pixel is `rangeM`. Values beyond `rangeM` clamp to it. `coverage[k]` is the fraction of that sector's columns with valid data.
- Returns a payload `asLaserScan()` accepts, so the Radar view and its sentence work unchanged.
- Tests (`scripts/test-sensorbus.ts`, radar section): an 80x1 image, fov 90 deg, 9 sectors, background 3.0 m, a 0.5 m obstacle in columns 40-49 -> sectors 4 and 5 read 0.5 and `nearestSector` reports bearing 45; invalid zeros are ignored; an empty sector reads `rangeM` with `coverage` 0; a 1280x800 all-invalid image yields all `rangeM`; round trip through `asLaserScan` + `describeScan`.

## 6. The K1 Max (separate device)

The printer's "AI LiDAR" is an Orbbec module wired into the printer's own computer and used by Creality's firmware for bed levelling and first-layer checks. It is not a PC-pluggable camera and there is no public SDK for it. Connecting the printer gives a networked 2D camera stream, which already works as a `camera` source. **Whether any depth is exposed over its network or USB is unverified.**

## 7. Open questions

- The original Ferret enumerates like the Pro on Linux. Do its frames read out with `read()` / `mmap`, and does the packed 10-bit layout match the Pro's (4 pixels per 5 bytes)? `scripts/fixtures/capture.py` has no decode path for the packed format yet.
- What latency and effective range does the near-field projection have in practice?
- Is there a Windows path at all without vendor binaries? (P3)
- What is the IMU's output format on the HID interface? ([tribuutscan] reads it; not documented here.)
