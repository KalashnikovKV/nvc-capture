# NVC Capture

Mobile capture client for **A System for Creating 3D Game Maps from Video**.

Records a bounded surface patch on a LiDAR phone and exports a bundle for [`neuralVideoCartography`](https://github.com/KalashnikovKV/neuralVideoCartography). Canonical product requirements live in the diploma blueprint / TZ (Russian); this README matches those contracts in English.

## Role in the system

| Stage | Capture app |
|-------|-------------|
| **Before diploma (now)** | Record + preflight + local share. Bundle: `video.mp4`, `poses.json`, `metadata.json`, metric depth. **No** cloud upload, **no** in-app map viewer. |
| **During diploma** | Same capture UX; operator shares / uploads the bundle into the **browser** (or later API). Acceptance platform stays **iOS / iPadOS + LiDAR**. |
| **After diploma** | Upload straight from the phone; Android enters acceptance. Full game / mandatory Unreal remain out of scope. |

Screens (TZ): record → bundle check → error / reshoot. Browser upload / walk is a separate React SPA, not this app.

## Stack

- **Expo SDK 57** + **React Native 0.86** + **React 19**
- **Expo Router**
- Native module **`expo-nvc-capture`**
  - iOS: **ARKit** + AVAssetWriter (+ **LiDAR** depth on Pro devices) — **MVP acceptance**
  - Android: **ARCore** (plumbing only; no metric depth; **not** diploma acceptance)

## Requirements

- Node.js 20+
- Xcode 16+ (physical iPhone / iPad with LiDAR for acceptance captures)
- Android Studio + ARCore device (optional / non-acceptance)
- **Expo Go is not supported** — development build required
- Simulator / browser: UI only, no AR recording

## Quick start

```bash
cd nvc-capture
npm install
npx expo prebuild
npx expo run:ios --device
```

## Tests

```bash
npm test
```

## Capture flow (80×80 cm map zone)

Default zone **80×80 cm** (configurable; larger = more compute). Metadata writes `"capture_mode": "map_zone"` (legacy `map_zone_1m` is not accepted as map-zone by nvc).

1. Open **Scan**, wait until AR is ready  
2. Aim at a floor / table / mock-up patch (~80×80 cm); no close-up faces  
3. **Record** → slow orbit **10–30 s**, covering floor and zone edges  
4. **Stop** (auto-stop at 30 s) → preflight  
5. **Share bundle** → local `nvc build` (before diploma) or browser upload (diploma)

```bash
nvc build capture_YYYY-MM-DD_HHMMSS/video.mp4 \
  --poses capture_YYYY-MM-DD_HHMMSS/poses.json \
  --metadata capture_YYYY-MM-DD_HHMMSS/metadata.json \
  --out ./map_artifact
```

On LiDAR devices the bundle includes metric ARKit depth and a floor plane — nvc uses `metric_depth_fusion` (acceptance path). Without depth, monocular runs only if enabled in nvc config (S3; not acceptance).

Green AR rails show the target square; **Record** locks the zone (orange rails) and writes `zone_anchor` (`size_m` ≈ `0.8`).

### How to shoot (TZ §4.3 / §5)

- Hold phone **~0.5–0.8 m** above the surface (guidance, not a hard reject)
- Orbit the patch; do not scan the whole room
- Show all four sides and corners
- Keep moving: **path ≥ 0.28 m**, **yaw ≥ 90°**
- Horizontal span by poses **≤ 0.92 m**

## Preflight (in-app)

Aligned with suitable / unsuitable input in the TZ:

- Continuous clip **10–30 s** (hard cap 30 s); poses schema 1.0.0 valid
- **path ≥ 0.28 m** — not a static take  
- **yaw ≥ 90°**  
- **horizontal span ≤ ~0.92 m**  
- Tracking breaks / bad timestamps → fail closed, ask to reshoot  

Fail preflight rather than shipping a bad bundle into the pipeline.

## Output files

```text
Documents/captures/<capture_id>/
├── video.mp4
├── poses.json
├── metadata.json
└── depth/               # LiDAR (iPhone / iPad Pro) — required for acceptance material
    ├── index.json
    ├── 000000.depth     # float32 LE, meters
    ├── 000000.conf      # uint8 confidence
    └── ...
```

### poses.json

- `schema_version`: `"1.0.0"`
- Y-up, meters, `camera_to_world`
- `source`: `"arkit"` | `"arcore"`
- `frames[]`: `{ timestamp_sec, transform }` from **video start**

### metadata.json

- `capture_mode`: `"map_zone"`
- `camera_intrinsics`, `floor_plane`, `zone_anchor` (`size_m`, `center`, `transform`, …)
- `depth`: `{ available, source, width, height, frame_count, index }`

### depth/index.json

Metric LiDAR ~5 Hz, up to 200 frames; timestamps share the poses clock. Intrinsics already scaled to the depth resolution.

Without LiDAR: `"depth": { "available": false }`.

## Project layout

```text
nvc-capture/
├── src/
│   ├── app/
│   ├── hooks/
│   ├── lib/              # preflight, zone constants (0.8 / 0.92), storage
│   └── __tests__/
└── modules/expo-nvc-capture/
```

## Related docs

- [MOBILE_APP_REQUIREMENTS.md](../neuralVideoCartography/docs/MOBILE_APP_REQUIREMENTS.md)
- [poses.schema.json](../neuralVideoCartography/schemas/poses.schema.json)
- [metadata.schema.json](../neuralVideoCartography/schemas/metadata.schema.json)

## Scope limits

- **In:** LiDAR capture, zone lock, preflight, local bundle export  
- **Not in this app:** cloud upload, 3D map preview, admin panel, game  
- **Not diploma acceptance:** Android, simulator, browser recording  
