import { zipSync } from 'fflate';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import type { CaptureResult, DepthIndexDocument } from 'expo-nvc-capture';

import { normalizeCaptureResult } from '@/lib/capture-types';
import { joinCapturePath, isSafeRelativePath } from '@/lib/path-utils';
import { readFileBytes, uint8ArrayToBase64 } from '@/lib/capture-storage';

async function cleanStaleZipFiles(activeCaptureId?: string): Promise<void> {
  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) {
    return;
  }

  let entries: string[] = [];
  try {
    entries = await FileSystem.readDirectoryAsync(cacheDirectory);
  } catch {
    return;
  }

  await Promise.all(
    entries
      .filter((entry) => entry.endsWith('.zip') && entry !== `${activeCaptureId}.zip`)
      .map((entry) =>
        FileSystem.deleteAsync(`${cacheDirectory}${entry}`, { idempotent: true }),
      ),
  );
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
      if (!isSafeRelativePath(relativePath)) {
        continue;
      }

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

  await cleanStaleZipFiles(normalized.captureId);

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
