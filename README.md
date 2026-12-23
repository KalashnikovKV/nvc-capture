<div align="center">

<img src=".github/assets/banner.svg" width="100%" alt="NVC Maps · iPhone app — nvc-capture: record an 80 × 80 cm spot with ARKit and LiDAR, check the take on the phone and send it to be built">

[![CI](https://github.com/KalashnikovKV/nvc-capture/actions/workflows/ci.yml/badge.svg)](https://github.com/KalashnikovKV/nvc-capture/actions/workflows/ci.yml)
![Expo SDK 57](https://img.shields.io/badge/Expo_SDK-57-000020?logo=expo&logoColor=white)
![React Native 0.86](https://img.shields.io/badge/React_Native-0.86-61DAFB?logo=react&logoColor=black)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/-TypeScript-3178C6?logo=typescript&logoColor=white)
![Swift · ARKit](https://img.shields.io/badge/Swift-ARKit_+_LiDAR-F05138?logo=swift&logoColor=white)
<br>
![iPhone](https://img.shields.io/badge/iPhone-with_LiDAR-000000?logo=apple&logoColor=white)
![Node.js 22](https://img.shields.io/badge/Node.js-22-5FA04E)
![Tests](https://img.shields.io/badge/tests-278-2EA44F)
![Coverage](https://img.shields.io/badge/coverage-98%25-2EA44F)

**[📱 Screens](#screens)** · **[🧭 Role](#role-in-the-system)** · **[▶️ Run on a phone](#run-on-a-phone)** · **[🧪 Tests](#tests)** · **[🎥 Capture flow](#capture-flow)** · **[📦 Output files](#output-files)**

</div>

The NVC Maps iPhone app (named NVC Maps on the home screen): the capture client of **A System for Creating 3D Game Maps from Video**.

Records a bounded surface patch on a LiDAR phone, checks it, and sends it to the [`neuralVideoCartography`](https://github.com/KalashnikovKV/neuralVideoCartography) service, which builds the map. The product requirements and the service documentation are in the [`neuralVideoCartography`](https://github.com/KalashnikovKV/neuralVideoCartography) repository; this README follows those contracts.

> [!NOTE]
> **For reviewers:** there is no APK, because the app is iOS only. Every CI run keeps an `ios-simulator-app` artifact (the app compiled for the iOS Simulator) and the JavaScript bundle `ios-js-bundle`. The main scenarios are shown in the video that comes with the submission. The web client's front-end documentation is [docs/frontend.md](https://github.com/KalashnikovKV/nvc-walk/blob/main/docs/frontend.md). Node.js version: 22.

<a id="screens"></a>

## 📱 Screens

<table>
<tr>
<td width="27%" align="center" valign="top">
<img src=".github/assets/capture.gif" width="230" alt="Recording on the Scan tab: coverage dots turn red, yellow and green while the phone walks around the spot">
<br><sub><b>Recording</b>: dots 🔴 a little · 🟡 more · 🟢 enough</sub>
</td>
<td align="center" valign="top">
<img src=".github/assets/phone-capture.jpg" alt="The first launch, recording on the Scan tab and a capture that passed the check">
<br><sub>First launch · recording on <b>Scan</b> · a capture that passed the check</sub>
<br><br>
<img src=".github/assets/phone-maps.png" alt="A capture that needs to be recorded again, My maps with the statuses of three maps, and the question before a computer is connected">
<br><sub>A capture to record again · <b>My maps</b> with build statuses · connecting a computer</sub>
</td>
</tr>
</table>

<sub>Screens drawn from the app's texts and styles. The recording runs over the real capture S1, and its dots are computed from that capture's LiDAR depth.</sub>

<a id="role-in-the-system"></a>

## 🧭 Role in the system

- 📷 **Scan**: record a spot of about 80×80 cm, check the take on the phone (preflight), keep it in **My maps**.
- ⬆️ **Build map**: the phone zips the capture (`video.mp4`, `poses.json`, `metadata.json`, LiDAR depth) and uploads it; My maps shows _Sending N% → Queued → Building → Ready_ or _Failed_ with the reason.
- 💻 **Use on a computer**: the sign-in page of the web client ([`nvc-walk`](https://github.com/KalashnikovKV/nvc-walk)) shows a QR code and an 8-character code. The app scans the code (or the user types it), shows which browser asks and approves it. That browser then sees this phone's maps. **Settings → Connected computers** lists and disconnects them.
- 🔑 There are no accounts: the phone registers once and keeps its device key in the iOS Keychain (this device only).

Acceptance platform: **iPhone with LiDAR** (iOS). The web client shows, walks and downloads the maps.

```mermaid
flowchart LR
    subgraph phone["📱 On the phone"]
        direction TB
        scan["📷 Scan<br/>AR ready, aim at ~80×80 cm"] --> rec["⏺️ Record<br/>slow orbit, 10–30 s"]
        rec --> stop["⏹️ Stop<br/>or auto-stop at 30 s"]
        stop --> pre{"✅ Preflight"}
        pre -- "fails: reshoot" --> scan
    end
    subgraph service["⚙️ With the service"]
        direction TB
        build["⬆️ Build map<br/>zip + upload"] --> maps["🗂️ My maps<br/>Sending → Queued → Building<br/>→ Ready or Failed"]
        maps --> pc["💻 Use on a computer<br/>QR code or typed code"]
    end
    phone -- "preflight passes" --> service
```

## 🧱 Stack

|     | Part                                      | What it is                                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ⚛️  | App                                       | **Expo SDK 57** + **React Native 0.86** + **React 19**                                                                                                                                                                                                                          |
| 🧭  | Navigation                                | **React Navigation 7**: a native stack (tabs + the Use on a computer modal) and bottom tabs, declared in `src/navigation`                                                                                                                                                       |
| 🧩  | Expo modules                              | `expo-camera` (QR codes), `expo-secure-store` (device key), `expo-file-system` (upload with progress)                                                                                                                                                                           |
| 🍏  | Native module **`expo-nvc-capture`**, iOS | **ARKit** + AVAssetWriter (+ **LiDAR** depth on Pro devices) — **MVP acceptance**; it also writes the capture zip straight from disk (`writeCaptureZip`: the video streamed and stored, the rest deflated, fixed entry dates), so a take never passes through JavaScript memory |
| 🤖  | Native module, Android                    | **ARCore** (plumbing only; no metric depth, no capture zip; **not** acceptance)                                                                                                                                                                                                 |

## 🧰 Requirements

- ✅ Node.js 22
- ✅ Xcode 16+ (physical iPhone with LiDAR for acceptance captures)
- ➖ Android Studio + ARCore device (optional / non-acceptance)
- ⛔ **Expo Go is not supported** — development build required
- 🖥️ Simulator / browser: UI only, no AR recording

## 🌐 Service address

The app talks to the service named at build time. Put it into `.env.local` (not committed):

```bash
EXPO_PUBLIC_NVC_SERVICE_URL=https://maps.example.com
```

> [!IMPORTANT]
> The device key goes with every request, so a release build refuses an address that does not start with `https://`. Variables are built into the JavaScript bundle: after changing the file restart Metro with `npx expo start --clear`. A development build also accepts plain HTTP for a local stack, for example `http://192.168.1.20:8000` (the Mac's address on the same Wi-Fi, where `docker compose up` runs the service).

<a id="run-on-a-phone"></a>

## ▶️ Run on a phone

Expo Go cannot load the AR module. Recording needs a development build installed on a physical iPhone; Metro only serves it JavaScript. The simulator shows the UI and does not record.

Unlock the phone and connect it with a cable. In **Settings → Developer** the computer must be trusted.

### 1. Point the developer tools at Xcode

Command Line Tools are not enough. If `xcode-select -p` prints `/Library/Developer/CommandLineTools`, switch it:

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

### 2. Install dependencies and generate the native project

```bash
cd nvc-capture
npm install
npx expo prebuild
```

Run `prebuild` again only when native config or native packages change (`--clean` after removing a plugin). It rewrites `ios/` and `android/`; the signing team comes from `.env.local` (step 3), so it survives.

### 3. Choose a development team

A device build cannot be installed while **Team** is **None**. The team is personal, so it is not in git: put its id into `.env.local` before `prebuild`, and `app.config.ts` passes it to the iOS project.

```bash
APPLE_TEAM_ID=ABCDE12345
```

The id is in Xcode → Settings → Accounts (add your Apple ID there first) or in an `Apple Development` certificate in Keychain Access (Organizational Unit). Without `.env.local`, pick the team by hand: `open ios/NVCCapture.xcworkspace` → **NVCCapture** target → **Signing & Capabilities** → **Team**, with **Automatically manage signing** on. Bundle id is `dev.neuralvideocartography.capture`.

### 4. Start Metro

In one terminal:

```bash
npx expo start
```

Leave it running. The development build on the phone loads the interface from this server: the Mac's address is built into the app. Do not scan the QR code Metro prints — it opens Expo Go, which cannot run this app.

### 5. Build and install on that phone

In a second terminal, pass the phone's own name from `xcrun devicectl list devices`. A simulator often has the same model name (`iPhone 15 Pro`); that name installs the simulator build, not the phone.

```bash
xcrun devicectl list devices
npx expo run:ios --device "<device name>"
```

Replace `<device name>` with the **Name** column of the connected phone. A successful device build prints `Debug-iphoneos` (not `Debug-iphonesimulator`) and replaces the app already on the phone.

<details>
<summary><b>🩹 If the build succeeds and install fails with <code>InvalidHostID</code></b></summary>

### If the build succeeds and install fails with `InvalidHostID`

The `.app` is already built. Expo's installer failed the pairing handshake. Install that binary with `devicectl`, using the **Identifier** from `xcrun devicectl list devices` and the `Debug-iphoneos/NVCCapture.app` path printed above `Build Succeeded`:

```bash
xcrun devicectl device install app --device <Identifier> <path-to-NVCCapture.app>
xcrun devicectl device process launch --device <Identifier> dev.neuralvideocartography.capture
```

The phone must stay unlocked. Metro from step 4 has to be running so the app can load the current interface.

</details>

### 6. Trust the developer on the phone (first install)

With a free Apple ID (a Personal Team) the first launch stops with `its profile has not been explicitly trusted by the user`, and the app icon opens **Untrusted Developer**. On the phone open **Settings → General → VPN & Device Management**, tap the **Apple Development** entry with your Apple ID under **Developer App** and trust it. The phone needs internet for this check. Then open the app from the home screen.

Allow **Local Network** access when the app asks: without it the app reaches neither Metro nor a service on the Mac. If it was denied, turn it on in **Settings → Privacy & Security → Local Network**.

> [!WARNING]
> A Personal Team profile expires after 7 days; then the app stops opening until step 5 runs again.

## 🏗️ Project structure

```text
index.ts              registerRootComponent(App)
src/
├── App.tsx           SafeAreaProvider, ErrorBoundary, NavigationContainer, splash
├── navigation/       MainFlow (RootStack: tabs + Use on a computer modal), RootStack, Tabs,
│                     types.ts (ScreenName, StackParamList, TabParamList, AppNavigationProp)
├── screens/          ScanScreen, MapsScreen, SettingsScreen, ConnectScreen, PrivacyScreen
├── components/       Button, CaptureCard, CaptureOverlay, CaptureResultSheet, TabBar, …
├── data/             service API (api.ts), captures, preflight, map builds; types/ — domain types;
│   └── hooks/        useScanScreen, useMapsScreen, useSettingsScreen, useConnectScreen, usePrivacyScreen,
│                     useCaptureSession, useTheme, useInterval; types.ts — screen state types
├── res/              colors.ts, constants.ts (spacing, zone limits, pairing, timings), locales/en.ts
└── utils/            small functions used in several places (errorMessage, formatAgo, confirmAction, …)
__tests__/            components/, screens/, data/, data/hooks/, navigation/, res/, utils/, fixtures/
```

- Screens are registered in `src/navigation` by `ScreenName`; code navigates with
  `navigation.navigate(ScreenName.Maps)`, never with strings.
- A screen or component is a PascalCase folder: `X.tsx`, `X.styles.ts`, `X.types.ts`, `index.ts`;
  its logic lives in a hook in `data/hooks`.
- Every folder exposes its public API through `index.ts`; files inside a folder import each other by
  relative path. `navigation/types` is imported directly, so screens do not import the navigators.
- Enums are `as const` objects with a type of the same name (`JobStatus.Queued`).

<a id="tests"></a>

## 🧪 Tests

[![CI](https://github.com/KalashnikovKV/nvc-capture/actions/workflows/ci.yml/badge.svg)](https://github.com/KalashnikovKV/nvc-capture/actions/workflows/ci.yml)

The suite guards the rules the phone owns: a take that is too short or too small is not a ready map and leaves no files on the phone, pose files must match schema 1.0.0 in Y-up meters, captures keep their maps when iOS moves the app folder, a 401 that does not come from the service keeps the device key, the zip refuses paths that leave the capture folder, camera permission failures stay on the permission screen, recording stops itself once at 30 seconds, and an uncaught render error can be retried.

| Layer                    | What it drives                                                                                   | Tool                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| 🧩 Unit                  | Preflight, zone limits, permissions, copy                                                        | Jest                                                   |
| 🎲 Property and contract | Any pose track stays finite; zone issues match the numeric limits; only schema 1.0.0 round-trips | fast-check                                             |
| 🧱 Component             | Scan, My maps, Settings, Use on a computer, result sheet, map card, error boundary               | React Native Testing Library                           |
| 🔗 Integration           | Stop, real preflight, capture index, list; Build map with upload progress and job status         | Jest, in-memory filesystem, mocked service             |
| 🚶 Journey               | Record, auto-stop at 30 s, ready sheet; short take asks for a reshoot                            | Same UI and hooks, native AR replaced by a test double |
| ⚡ Speed                 | A 4000-frame track is scored in under a second                                                   | Jest                                                   |

```bash
npm test
npm run lint
npm run typecheck
```

`npm test` collects coverage and fails when statement, branch, function, or line coverage of `src/` drops below 70%.

GitHub Actions runs on every push and pull request. The run is one chain, and each box waits for the previous one:

```mermaid
flowchart LR
    lint["🔍 Lint<br/>code and types"] --> test["🧪 Test<br/>coverage"]
    test --> bundle["📦 Bundle<br/>ios-js-bundle"]
    bundle --> ios["🍏 iOS<br/>ios-simulator-app"]
    ios --> publish["🚀 Publish<br/>both artifacts there"]
```

Lint checks the code and the TypeScript types of the app and the tests. Test runs the suite and stores `coverage`. Bundle exports the iOS JavaScript bundle and stores `ios-js-bundle`. iOS generates the native project, compiles `NVCCapture` for the simulator, and stores `ios-simulator-app`. Publish downloads both artifacts and fails if either file is missing. A failed box stops the rest of the chain.

The simulator app is unsigned. A build for a physical iPhone needs an Apple distribution certificate, which is not stored in the repository. ARKit on a LiDAR phone is not driven in CI. This repository has no job queue, so the run does not open a map or walk a collision mesh.

<a id="capture-flow"></a>

## 🎥 Capture flow (80×80 cm map zone)

Default zone **80×80 cm** (configurable; larger = more compute). Metadata writes `"capture_mode": "map_zone"` (legacy `map_zone_1m` is not accepted as map-zone by nvc).

0. On first launch: the introduction, then the capture terms: record your own place or with the owner's permission, no people, documents or screens in the frame. They are asked once, and again when their text changes; the version accepted is sent with every capture. **Settings → Privacy** says what is kept, for how long, and how to delete it.
1. Open **Scan**, wait until AR is ready
2. Aim at a floor / table / mock-up patch (~80×80 cm); no close-up faces
3. **Record** → slow orbit **10–30 s**, covering floor and zone edges
4. **Stop** (auto-stop at 30 s) → preflight
5. **Build map** → My maps follows the build; **Use on a computer** opens it in the browser
6. **⋯ → Delete from service** deletes a map with its capture and files from the service, after a confirmation; the capture stays on the phone and can be built again. **⋯ → Delete capture** removes it from the phone only. A map being built cannot be deleted until its build ends, and a computer signed in with the QR code cannot delete maps.
7. Offline or for debugging: **⋯ → Share capture file** exports the same zip (AirDrop, Files) for the web client's _Add capture_ dialog or a local run:

```bash
nvc build capture_YYYY-MM-DD_HHMMSS/video.mp4 \
  --poses capture_YYYY-MM-DD_HHMMSS/poses.json \
  --metadata capture_YYYY-MM-DD_HHMMSS/metadata.json \
  --out ./map_artifact
```

On LiDAR devices the bundle includes metric ARKit depth and a floor plane — nvc uses `metric_depth_fusion` (acceptance path). Without depth, monocular runs only if enabled in nvc config (S3; not acceptance).

Green AR rails show the target square; **Record** locks the zone (orange rails) and writes `zone_anchor` (`size_m` ≈ `0.8`). The locked rails sit on an ARKit anchor, so they stay on the floor when tracking corrects its drift during the walk; `zone_anchor` keeps the transform locked at **Record**.

While a take is recorded, bright dots show what the depth sensor has measured in the zone (`ZoneCoverage.swift`): five times a second the depth with medium or high confidence fills 1 cm cells, a close sample (45 cm or nearer) counting fully and a far one less. Only the cells the camera sees are drawn — red a little, yellow more, green enough — so a surface with no dots (a thin dark strap, a side filmed from far away) is where to come closer. The legend sits under the progress line, and the introduction has a slide about it. The recorded files do not change.

| 🔴 Red            | 🟡 Yellow | 🟢 Green | ⚫ No dots  |
| ----------------- | --------- | -------- | ----------- |
| measured a little | more      | enough   | come closer |

### How to shoot

- 📏 Hold phone **~0.5–0.8 m** above the surface (guidance, not a hard reject)
- 🔄 Orbit the patch; do not scan the whole room
- 🔲 Show all four sides and corners
- 🚶 Keep moving: **path ≥ 0.28 m**, **yaw ≥ 90°**
- 🧭 Phone path (horizontal span by poses) **≤ 2.6 m** (`MAX_WALK_SPAN_M` = 2 × 1.3 m). The zone itself is 0.8 m; walking around an 80 cm spot the phone's path is 1.3–2 m across

## ✅ Preflight (in-app)

Aligned with the product requirements for suitable and unsuitable input:

- Continuous clip **10–30 s** (hard cap 30 s); poses schema 1.0.0 valid
- **path ≥ 0.28 m** — not a static take
- **yaw ≥ 90°**
- **phone path span ≤ 2.6 m** (`zone_too_large` otherwise): the path around an 80 cm spot is 1.3–2 m across, the zone itself is 0.8 m
- Tracking breaks / bad timestamps → fail closed, ask to reshoot

> [!TIP]
> Fail preflight rather than shipping a bad bundle into the pipeline.

<a id="output-files"></a>

## 📦 Output files

```text
Documents/captures/<capture_id>/
├── video.mp4
├── poses.json
├── metadata.json
└── depth/               # LiDAR (iPhone Pro) — required for acceptance material
    ├── index.json
    ├── 000000.depth     # float32 LE, meters
    ├── 000000.conf      # uint8 confidence
    └── ...
```

The `captures` folder is excluded from iCloud and computer backups (set at app start and at every take). Zips left behind by an interrupted upload or by the share sheet are removed at app start (`clearUploadLeftovers`).

### poses.json

- `schema_version`: `"1.0.0"`
- Y-up, meters, `camera_to_world`
- `source`: `"arkit"` | `"arcore"`
- `frames[]`: `{ timestamp_sec, transform }` from **video start**

### metadata.json

- `capture_mode`: `"map_zone"`
- `camera_intrinsics`, `floor_plane`, `zone_anchor` (`size_m`, `center`, `transform`, …)
- `depth`: `{ available, source, width, height, frame_count, index }`
- `safety_square`, `invisible_walls`: the two switches of Settings → Map for the next captures, both on by default — the white square under the map, and the walls nobody sees on the edges of the zone in `collision.glb`, so a character stops there

### depth/index.json

Metric LiDAR ~5 Hz, up to 200 frames; timestamps share the poses clock. Intrinsics already scaled to the depth resolution.

Without LiDAR: `"depth": { "available": false }`.

## 🗺️ Project layout

```text
nvc-capture/
├── src/
│   ├── App.tsx           app root: providers, error boundary, navigation, splash
│   ├── navigation/       stack and tabs, screen names, route types
│   ├── screens/          Scan, My maps, Settings, Use on a computer, Privacy (one folder each)
│   ├── components/       shared UI: buttons, capture overlay, result sheet, map card, tab bar
│   ├── data/             service API, capture files and index, preflight, zone, map builds, pairing codes
│   │   ├── hooks/        one logic hook per screen, capture session, theme
│   │   └── types/        domain types
│   ├── res/              colors, constants, English texts (locales/)
│   └── utils/            small helpers used in several places
├── modules/expo-nvc-capture/   native module: Swift ARKit recording, LiDAR depth, capture zip (ios/); JS wrapper (src/); Android plumbing (android/)
└── __tests__/            mirrors src: components, data, navigation, res, screens, utils, fixtures
```

## 🔗 Related docs

- [poses.schema.json](https://github.com/KalashnikovKV/neuralVideoCartography/blob/main/schemas/poses.schema.json)
- [metadata.schema.json](https://github.com/KalashnikovKV/neuralVideoCartography/blob/main/src/nvc/schemas/metadata.schema.json)

## 🎯 Scope limits

- ✅ **The app does:** record with ARKit and LiDAR, check the capture on the phone, send it to the NVC Maps service, follow the build in My maps, approve a computer's sign-in by QR code or typed code, manage connected computers.
- ❌ **The app does not:** show a 3D map preview (the browser shows and walks the map), have accounts (the phone is identified by its device key), or run on Android as an acceptance platform.
- 📱 **Devices:** iPhone only. `supportsTablet` is `false` in `app.json`, so an iPad runs the app in compatibility mode.
- 🚫 **Not acceptance:** Android, simulator, browser recording.

---

<div align="center">
<sub><b>NVC Maps</b> · <b>📱 nvc-capture</b> · <a href="https://github.com/KalashnikovKV/neuralVideoCartography">⚙️ neuralVideoCartography</a> · <a href="https://github.com/KalashnikovKV/nvc-walk">🌐 nvc-walk</a></sub>
</div>
