# NVC Capture

Мобильное приложение для **neuralVideoCartography**: одна кнопка «Запись» → `video.mp4` + `poses.json` в формате schema 1.0.0.

Отдельный проект от Python-пакета [`neuralVideoCartography`](../neuralVideoCartography).

## Стек

- **Expo SDK 57** + **React Native 0.86** + **React 19**
- **Expo Router** (file-based routing)
- Локальный native module **`expo-nvc-capture`**
  - iOS: **ARKit** + AVAssetWriter
  - Android: **ARCore** + MediaCodec/MediaMuxer

## Требования

- Node.js 20+
- Xcode 16+ (iOS, только физическое устройство с ARKit)
- Android Studio + устройство с ARCore
- **Expo Go не подходит** — нужен development build (нативный AR-модуль)

## Быстрый старт

```bash
cd nvc-capture
npm install
npx expo prebuild
npx expo run:ios --device
# или
npx expo run:android --device
```

## Использование (зона 1×1 м)

Цель — **одна карта до 1 m × 1 m** (пол + края зоны), не вся комната.

1. Откройте **Capture**, дождитесь `Tracking: OK`
2. Наведите камеру на **участок ~1×1 m** на полу
3. **Record** → **10–30 сек** медленно **обойдите зону по кругу**, снимая пол и края
4. **Stop** → preflight проверит размер зоны и обход
5. **Share bundle** → на Mac `nvc build`

```bash
nvc build capture_YYYY-MM-DD_HHMMSS/video.mp4 \
  --poses capture_YYYY-MM-DD_HHMMSS/poses.json \
  --metadata capture_YYYY-MM-DD_HHMMSS/metadata.json \
  --out ./map_artifact
```

`nvc` автоматически подстроит глубину и voxel под зону **1×1 m** (по `capture_mode` и span из poses). Для комнаты можно явно задать `--depth-far 6`.

На устройствах с **LiDAR** bundle дополнительно содержит метрическую глубину ARKit и плоскость пола — `nvc` использует их вместо монокулярной оценки, что убирает «размазывание» объекта и плавающий пол. Статус видно прямо в приложении: `Depth: LiDAR ready` / `Floor: locked`.

Перед записью наведите камеру на участок — в AR появятся **зелёные рельсы** 1×1 m. Нажатие **Record** фиксирует зону (**оранжевые рельсы**, «Zone locked») и пишет `zone_anchor` в `metadata.json`. `nvc build` обрежет облако точек ровно по этому квадрату.

### Как снимать 1×1 m

- Держите телефон на **~0.5–0.8 m** над полом, наклон 30–45°
- Идите **по кругу** вокруг патча (~0.5 m радиус), не по всей комнате
- Покажите **все 4 стороны** зоны + углы
- Не стойте на месте — нужен **обход** (~0.35 m+ пути) и **смена ракурса** (90°+)

## Preflight (в приложении)

- video ≥ 5 сек, poses валидны
- **path ≥ 0.35 m** — был обход, не статичная съёмка
- **yaw ≥ 90°** — разные ракурсы
- **horizontal span ≤ ~1.15 m** — не сняли полкомнаты
- рекомендуется **10–30 сек**

## Выходные файлы

Каждая съёмка сохраняется в `Documents/captures/<capture_id>/`:

```text
capture_2026-08-06_161500/
├── video.mp4
├── poses.json
├── metadata.json
└── depth/               # только iPhone Pro / iPad Pro с LiDAR
    ├── index.json
    ├── 000000.depth     # float32 LE, метры
    ├── 000000.conf      # uint8, 0=low 1=medium 2=high
    └── ...
```

### poses.json

- `schema_version`: `"1.0.0"`
- `coordinate_system`: Y-up, meters, `camera_to_world`
- `source`: `"arkit"` | `"arcore"`
- `frames[]`: `{ timestamp_sec, transform }` — timestamp от **старта video**

### metadata.json

Кроме размеров видео и длительности содержит три блока, на которые опирается `nvc build`:

- `camera_intrinsics` — реальные `fx, fy, cx, cy, width, height` из ARKit/ARCore вместо угадывания FOV
- `floor_plane` — плоскость пола из `ARPlaneAnchor`: `y`, `normal`, `center`, `extent`, `classification`
- `zone_anchor` — **заблокированная зона 1×1 m** при нажатии Record: `size_m`, `center`, `transform` (camera_to_world), `source`
- `depth` — доступность метрической глубины: `available`, `source`, `width`, `height`, `frame_count`, `index`

### depth/index.json

Метрическая глубина ARKit (LiDAR), выровненная по кадрам видео. Пишется ~5 раз в секунду, до 200 кадров.

- `format`: `float32_le`, `units`: `meters` — плотный массив `width × height` без padding
- `intrinsics` — intrinsics, **уже пересчитанные** под разрешение depth-карты (обычно 256×192)
- `frames[]`: `{ timestamp_sec, depth_file, confidence_file }` — timestamp в той же шкале, что и `poses.json`

Если глубины нет (нет LiDAR или Android), в `metadata.json` будет `"depth": { "available": false }`,
и `nvc` откатится на монокулярную оценку глубины.

## Preflight (в приложении)

Перед сохранением проверяется schema/timestamps poses и **зона 1×1 m** (см. выше).

## Структура проекта

```text
nvc-capture/
├── src/
│   ├── app/              # Expo Router screens
│   ├── hooks/            # useCaptureSession
│   └── lib/              # poses, preflight, captures
└── modules/
    └── expo-nvc-capture/ # ARKit/ARCore native module
```

## Связанные документы

- [MOBILE_APP_REQUIREMENTS.md](../neuralVideoCartography/docs/MOBILE_APP_REQUIREMENTS.md)
- [poses.schema.json](../neuralVideoCartography/schemas/poses.schema.json)

## Ограничения MVP

- AR preview + запись только на физических устройствах
- Web / симулятор: UI без AR
- Upload в облако, overlay зоны съёмки, 3D preview — не входят в MVP
