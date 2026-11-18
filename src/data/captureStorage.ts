import * as FileSystem from 'expo-file-system/legacy';

import type { CaptureMetadata } from 'expo-nvc-capture';

import { CAPTURE_ID_PATTERN, normalizeCaptureResult } from './captureRecords';
import type { CaptureFiles, SavedCapture } from './types';

export const CAPTURES_ROOT = `${FileSystem.documentDirectory}captures`;

/**
 * Where the files of a capture are, built from its id. iOS may move the app folder when it
 * updates or reinstalls the app, so a stored absolute path is never trusted.
 */
export function captureFiles(captureId: string): CaptureFiles {
  const directory = `${CAPTURES_ROOT}/${captureId}`;
  return {
    directory,
    videoPath: `${directory}/video.mp4`,
    posesPath: `${directory}/poses.json`,
    metadataPath: `${directory}/metadata.json`,
    depthIndexPath: `${directory}/depth/index.json`,
  };
}

export async function ensureCapturesRoot(): Promise<void> {
  await FileSystem.makeDirectoryAsync(CAPTURES_ROOT, { intermediates: true });
}

async function captureFromDirectory(captureId: string): Promise<SavedCapture | null> {
  const files = captureFiles(captureId);

  const [videoInfo, posesInfo] = await Promise.all([
    FileSystem.getInfoAsync(files.videoPath),
    FileSystem.getInfoAsync(files.posesPath),
  ]);

  if (!videoInfo.exists || !posesInfo.exists) {
    return null;
  }

  let durationSec = 0;
  let poseCount = 0;
  let depthFrameCount = 0;
  let floorDetected = false;

  const metadataInfo = await FileSystem.getInfoAsync(files.metadataPath);
  if (metadataInfo.exists) {
    try {
      const metadata = JSON.parse(
        await FileSystem.readAsStringAsync(files.metadataPath),
      ) as Partial<CaptureMetadata>;
      durationSec = metadata.duration_sec ?? 0;
      depthFrameCount = metadata.depth?.frame_count ?? 0;
      floorDetected = metadata.floor_plane != null;
    } catch {
      // metadata is optional for listing
    }
  }

  try {
    const poses = JSON.parse(await FileSystem.readAsStringAsync(files.posesPath)) as {
      frames?: { timestamp_sec?: number }[];
    };
    poseCount = poses.frames?.length ?? 0;
    if (!durationSec && poseCount > 0) {
      durationSec = poses.frames?.at(-1)?.timestamp_sec ?? 0;
    }
  } catch {
    return null;
  }

  const hasDepth = (await FileSystem.getInfoAsync(files.depthIndexPath)).exists;

  const directoryInfo = await FileSystem.getInfoAsync(files.directory);
  const savedAt =
    directoryInfo.exists && 'modificationTime' in directoryInfo && directoryInfo.modificationTime
      ? new Date(directoryInfo.modificationTime * 1000).toISOString()
      : new Date().toISOString();

  return {
    ...normalizeCaptureResult({
      captureId,
      ...files,
      durationSec,
      poseCount,
      depthFrameCount,
      floorDetected,
      depthIndexPath: hasDepth ? files.depthIndexPath : undefined,
    }),
    preflightOk: false,
    savedAt,
  };
}

/**
 * Discover native capture folders that were never written to index.json. Folders in `known`
 * are skipped: reading one means parsing its whole poses.json, and the index already has it.
 */
export async function scanDiskCaptures(
  known: ReadonlySet<string> = new Set(),
): Promise<SavedCapture[]> {
  await ensureCapturesRoot();

  let entries: string[] = [];
  try {
    entries = await FileSystem.readDirectoryAsync(CAPTURES_ROOT);
  } catch {
    return [];
  }

  const discovered: SavedCapture[] = [];
  for (const entry of entries) {
    if (!CAPTURE_ID_PATTERN.test(entry) || known.has(entry)) {
      continue;
    }

    const info = await FileSystem.getInfoAsync(captureFiles(entry).directory);
    if (!info.exists || !info.isDirectory) {
      continue;
    }

    const capture = await captureFromDirectory(entry);
    if (capture) {
      discovered.push(capture);
    }
  }

  return discovered;
}
