import * as FileSystem from 'expo-file-system/legacy';

import { CAPTURE_ID_PATTERN, normalizeCaptureResult, type SavedCapture } from '@/lib/capture-types';

export const CAPTURES_ROOT = `${FileSystem.documentDirectory}captures`;

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

export async function ensureCapturesRoot(): Promise<void> {
  await FileSystem.makeDirectoryAsync(CAPTURES_ROOT, { intermediates: true });
}

export async function readFileBytes(path: string): Promise<Uint8Array | null> {
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) {
    return null;
  }

  const base64 = await FileSystem.readAsStringAsync(path, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return base64ToUint8Array(base64);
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
      frames?: { timestamp_sec?: number }[];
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
export async function scanDiskCaptures(): Promise<SavedCapture[]> {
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
