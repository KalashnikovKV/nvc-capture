import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import {
  ExpoNvcCaptureModule,
  type CaptureResult,
  type DepthIndexDocument,
} from 'expo-nvc-capture';

import { isSafeRelativePath, joinSafePath } from '@/utils';

import { normalizeCaptureResult } from './captureRecords';

const DEPTH_INDEX = 'depth/index.json';

async function cleanStaleZipFiles(activeCaptureId: string): Promise<void> {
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
      .map((entry) => FileSystem.deleteAsync(`${cacheDirectory}${entry}`, { idempotent: true })),
  );
}

async function readDepthIndex(depthIndexPath: string): Promise<DepthIndexDocument | null> {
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

/** The files of a capture to pack, relative to its folder; depth frames come from the index. */
async function listBundleFiles(capture: CaptureResult): Promise<string[]> {
  const [video, poses] = await Promise.all([
    FileSystem.getInfoAsync(capture.videoPath),
    FileSystem.getInfoAsync(capture.posesPath),
  ]);
  if (!video.exists || !poses.exists) {
    throw new Error('The capture is incomplete: the video or the camera poses are missing.');
  }

  const files = ['video.mp4', 'poses.json', 'metadata.json'];
  const index = await readDepthIndex(joinSafePath(capture.directory, DEPTH_INDEX));
  if (index) {
    files.push(DEPTH_INDEX);
    for (const frame of index.frames) {
      for (const path of [frame.depth_file, frame.confidence_file]) {
        if (path && isSafeRelativePath(path)) {
          files.push(path);
        }
      }
    }
  }
  return files;
}

/**
 * Pack a capture into folder/<captureId>.zip. The AR module writes the zip from the files on
 * disk, so the video never passes through JavaScript memory.
 */
async function writeZip(capture: CaptureResult, folder: string): Promise<string> {
  const normalized = normalizeCaptureResult(capture);
  const zipUri = `${folder}${normalized.captureId}.zip`;
  const files = await listBundleFiles(normalized);
  await ExpoNvcCaptureModule.writeCaptureZip(normalized.directory, files, zipUri);
  return zipUri;
}

const uploadFolder = () => `${FileSystem.cacheDirectory}uploads/`;

/** The zip that Build map sends; it lives in cache/uploads/ and is deleted after sending. */
export async function writeUploadZip(capture: CaptureResult): Promise<string> {
  const folder = uploadFolder();
  await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
  return writeZip(capture, folder);
}

export async function shareCaptureBundle(capture: CaptureResult): Promise<void> {
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device.');
  }

  const normalized = normalizeCaptureResult(capture);
  await cleanStaleZipFiles(normalized.captureId);
  const zipUri = await writeZip(normalized, FileSystem.cacheDirectory ?? '');

  await Sharing.shareAsync(zipUri, {
    dialogTitle: `Share ${normalized.captureId}`,
    mimeType: 'application/zip',
    UTI: 'public.zip-archive',
  });
}

/**
 * Zips left in the cache, removed at start: those of uploads the app was closed in the middle of
 * (nothing is sending at start, so the whole folder goes) and those of captures sent through the
 * share sheet, which stay until the next share. Each holds a video of a place, up to hundreds of
 * megabytes, so none is kept longer than it is needed.
 */
export async function clearUploadLeftovers(): Promise<void> {
  if (!FileSystem.cacheDirectory) {
    return;
  }
  await FileSystem.deleteAsync(uploadFolder(), { idempotent: true }).catch(
    (cleanError: unknown) => {
      console.error('Could not clear old upload zips', cleanError);
    },
  );
  await cleanStaleZipFiles('').catch((cleanError: unknown) => {
    console.error('Could not clear old shared zips', cleanError);
  });
}
