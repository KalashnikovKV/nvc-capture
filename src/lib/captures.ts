import { zipSync } from 'fflate';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import type { CaptureResult, DepthIndexDocument } from 'expo-nvc-capture';

export interface SavedCapture extends CaptureResult {
  preflightOk: boolean;
  savedAt: string;
}

const CAPTURES_ROOT = `${FileSystem.documentDirectory}captures`;
const INDEX_FILE = `${CAPTURES_ROOT}/index.json`;
const CAPTURE_ID_PATTERN = /^capture_\d{4}-\d{2}-\d{2}_\d{6}$/;

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

async function ensureCapturesRoot(): Promise<void> {
  await FileSystem.makeDirectoryAsync(CAPTURES_ROOT, { intermediates: true });
}

async function readFileBytes(path: string): Promise<Uint8Array | null> {
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) {
    return null;
  }

  const base64 = await FileSystem.readAsStringAsync(path, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return base64ToUint8Array(base64);
}

async function readIndex(): Promise<SavedCapture[]> {
  const info = await FileSystem.getInfoAsync(INDEX_FILE);
  if (!info.exists) {
    return [];
  }

  try {
    const raw = await FileSystem.readAsStringAsync(INDEX_FILE);
    const parsed = JSON.parse(raw) as SavedCapture[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeIndex(captures: SavedCapture[]): Promise<void> {
  await ensureCapturesRoot();
  await FileSystem.writeAsStringAsync(INDEX_FILE, JSON.stringify(captures, null, 2));
}

function normalizeCaptureResult(
  capture: Partial<CaptureResult> & Pick<CaptureResult, 'captureId' | 'directory'>,
): CaptureResult {
  const directory = capture.directory.endsWith('/')
    ? capture.directory.slice(0, -1)
    : capture.directory;

  return {
    captureId: capture.captureId,
    directory,
    videoPath: capture.videoPath ?? `${directory}/video.mp4`,
    posesPath: capture.posesPath ?? `${directory}/poses.json`,
    metadataPath: capture.metadataPath ?? `${directory}/metadata.json`,
    durationSec: capture.durationSec ?? 0,
    poseCount: capture.poseCount ?? 0,
    depthFrameCount: capture.depthFrameCount ?? 0,
    floorDetected: capture.floorDetected ?? false,
    depthIndexPath: capture.depthIndexPath,
  };
}

async function captureFromDirectory(captureId: string, directory: string): Promise<SavedCapture | null> {
  const videoPath = `${directory}/video.mp4`;
  const posesPath = `${directory}/poses.json`;
  const metadataPath = `${directory}/metadata.json`;

  const [videoInfo, posesInfo] = await Promise.all([
    FileSystem.getInfoAsync(videoPath),
    FileSystem.getInfoAsync(posesPath),
  ]);

  if (!videoInfo.exists || !posesInfo.exists) {
    return null;
  }

  let durationSec = 0;
  let poseCount = 0;
  let depthFrameCount = 0;
  let floorDetected = false;
  let depthIndexPath: string | undefined;

  const metadataInfo = await FileSystem.getInfoAsync(metadataPath);
  if (metadataInfo.exists) {
    try {
      const metadata = JSON.parse(await FileSystem.readAsStringAsync(metadataPath)) as {
        duration_sec?: number;
        depth?: { frame_count?: number };
        floor_plane?: unknown;
      };
      durationSec = metadata.duration_sec ?? 0;
      depthFrameCount = metadata.depth?.frame_count ?? 0;
      floorDetected = metadata.floor_plane != null;
    } catch {
      // metadata is optional for listing
    }
  }

  try {
    const poses = JSON.parse(await FileSystem.readAsStringAsync(posesPath)) as {
      frames?: Array<{ timestamp_sec?: number }>;
    };
    poseCount = poses.frames?.length ?? 0;
    if (!durationSec && poseCount > 0) {
      durationSec = poses.frames?.at(-1)?.timestamp_sec ?? 0;
    }
  } catch {
    return null;
  }

  const depthIndex = `${directory}/depth/index.json`;
  if ((await FileSystem.getInfoAsync(depthIndex)).exists) {
    depthIndexPath = depthIndex;
  }

  const directoryInfo = await FileSystem.getInfoAsync(directory);
  const savedAt =
    directoryInfo.exists && 'modificationTime' in directoryInfo && directoryInfo.modificationTime
      ? new Date(directoryInfo.modificationTime * 1000).toISOString()
      : new Date().toISOString();

  return {
    ...normalizeCaptureResult({
      captureId,
      directory,
      videoPath,
      posesPath,
      metadataPath,
      durationSec,
      poseCount,
      depthFrameCount,
      floorDetected,
      depthIndexPath,
    }),
    preflightOk: false,
    savedAt,
  };
}

/** Discover native capture folders that were never written to index.json. */
async function scanDiskCaptures(): Promise<SavedCapture[]> {
  await ensureCapturesRoot();

  let entries: string[] = [];
  try {
    entries = await FileSystem.readDirectoryAsync(CAPTURES_ROOT);
  } catch {
    return [];
  }

  const discovered: SavedCapture[] = [];
  for (const entry of entries) {
    if (!CAPTURE_ID_PATTERN.test(entry)) {
      continue;
    }

    const directory = `${CAPTURES_ROOT}/${entry}`;
    const info = await FileSystem.getInfoAsync(directory);
    if (!info.exists || !info.isDirectory) {
      continue;
    }

    const capture = await captureFromDirectory(entry, directory);
    if (capture) {
      discovered.push(capture);
    }
  }

  return discovered;
}

async function reconcileCaptures(): Promise<SavedCapture[]> {
  const indexed = await readIndex();
  const onDisk = await scanDiskCaptures();

  const byId = new Map<string, SavedCapture>();
  for (const capture of onDisk) {
    byId.set(capture.captureId, capture);
  }
  for (const capture of indexed) {
    const existing = byId.get(capture.captureId);
    byId.set(capture.captureId, {
      ...capture,
      ...normalizeCaptureResult(capture),
      preflightOk: capture.preflightOk,
      savedAt: capture.savedAt || existing?.savedAt || new Date().toISOString(),
    });
  }

  const merged = Array.from(byId.values());
  const existing: SavedCapture[] = [];
  for (const capture of merged) {
    const videoInfo = await FileSystem.getInfoAsync(capture.videoPath);
    if (videoInfo.exists) {
      existing.push(capture);
    }
  }

  existing.sort((left, right) => right.savedAt.localeCompare(left.savedAt));

  const indexedIds = new Set(indexed.map((entry) => entry.captureId));
  const hasNewOnDisk = onDisk.some((entry) => !indexedIds.has(entry.captureId));
  if (hasNewOnDisk || existing.length !== indexed.length) {
    await writeIndex(existing);
  }

  return existing;
}

export async function listCaptures(): Promise<SavedCapture[]> {
  return reconcileCaptures();
}

export async function saveCapture(
  capture: CaptureResult,
  preflightOk: boolean,
): Promise<SavedCapture> {
  const normalized = normalizeCaptureResult(capture);
  const saved: SavedCapture = {
    ...normalized,
    preflightOk,
    savedAt: new Date().toISOString(),
  };

  const captures = await reconcileCaptures();
  const withoutDuplicate = captures.filter((entry) => entry.captureId !== saved.captureId);
  withoutDuplicate.unshift(saved);
  await writeIndex(withoutDuplicate);
  return saved;
}

export async function deleteCapture(captureId: string): Promise<void> {
  const captures = await reconcileCaptures();
  const capture = captures.find((entry) => entry.captureId === captureId);
  if (!capture) {
    throw new Error(`Capture "${captureId}" not found.`);
  }

  const directoryInfo = await FileSystem.getInfoAsync(capture.directory);
  if (directoryInfo.exists) {
    await FileSystem.deleteAsync(capture.directory, { idempotent: true });
  }

  const zipUri = `${FileSystem.cacheDirectory}${captureId}.zip`;
  const zipInfo = await FileSystem.getInfoAsync(zipUri);
  if (zipInfo.exists) {
    await FileSystem.deleteAsync(zipUri, { idempotent: true });
  }

  await writeIndex(captures.filter((entry) => entry.captureId !== captureId));
}

function joinCapturePath(directory: string, relativePath: string): string {
  return directory.endsWith('/')
    ? `${directory}${relativePath}`
    : `${directory}/${relativePath}`;
}

async function readDepthIndex(capture: CaptureResult): Promise<DepthIndexDocument | null> {
  const depthIndexPath =
    capture.depthIndexPath ?? joinCapturePath(capture.directory, 'depth/index.json');

  const info = await FileSystem.getInfoAsync(depthIndexPath);
  if (!info.exists) {
    return null;
  }

  try {
    const raw = await FileSystem.readAsStringAsync(depthIndexPath);
    const parsed = JSON.parse(raw) as DepthIndexDocument;
    return Array.isArray(parsed?.frames) ? parsed : null;
  } catch {
    return null;
  }
}

async function collectDepthFiles(
  capture: CaptureResult,
): Promise<Record<string, Uint8Array>> {
  const depthIndexPath =
    capture.depthIndexPath ?? joinCapturePath(capture.directory, 'depth/index.json');
  const index = await readDepthIndex({ ...capture, depthIndexPath });
  if (!index) {
    return {};
  }

  const files: Record<string, Uint8Array> = {};

  const indexBytes = await readFileBytes(depthIndexPath);
  if (indexBytes) {
    files['depth/index.json'] = indexBytes;
  }

  for (const frame of index.frames) {
    const relativePaths = [frame.depth_file, frame.confidence_file].filter(
      (path): path is string => Boolean(path),
    );

    for (const relativePath of relativePaths) {
      const bytes = await readFileBytes(joinCapturePath(capture.directory, relativePath));
      if (bytes) {
        files[relativePath] = bytes;
      }
    }
  }

  return files;
}

export async function shareCaptureBundle(capture: CaptureResult): Promise<void> {
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device.');
  }

  const normalized = normalizeCaptureResult(capture);
  const video = await readFileBytes(normalized.videoPath);
  const poses = await readFileBytes(normalized.posesPath);

  if (!video || !poses) {
    throw new Error('Capture bundle is incomplete. Expected video.mp4 and poses.json.');
  }

  const bundleFiles: Record<string, Uint8Array> = {
    'video.mp4': video,
    'poses.json': poses,
  };

  const metadata = await readFileBytes(normalized.metadataPath);
  if (metadata) {
    bundleFiles['metadata.json'] = metadata;
  }

  Object.assign(bundleFiles, await collectDepthFiles(normalized));

  const zipped = zipSync(bundleFiles);
  const zipUri = `${FileSystem.cacheDirectory}${normalized.captureId}.zip`;

  await FileSystem.writeAsStringAsync(zipUri, uint8ArrayToBase64(zipped), {
    encoding: FileSystem.EncodingType.Base64,
  });

  await Sharing.shareAsync(zipUri, {
    dialogTitle: `Share ${normalized.captureId}`,
    mimeType: 'application/zip',
    UTI: 'public.zip-archive',
  });
}

export function formatDuration(seconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, '0')}`;
}
