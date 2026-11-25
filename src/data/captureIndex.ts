import * as FileSystem from 'expo-file-system/legacy';

import type { CaptureResult } from 'expo-nvc-capture';

import {
  assertValidCaptureId,
  isSavedCapture,
  JOB_ID_PATTERN,
  normalizeCaptureResult,
} from './captureRecords';
import type { SavedCapture } from './types';
import {
  CAPTURES_ROOT,
  captureFiles,
  ensureCapturesRoot,
  scanDiskCaptures,
} from './captureStorage';

const INDEX_FILE = `${CAPTURES_ROOT}/index.json`;

/** An indexed capture with its paths rebuilt from its id; the index may hold paths of an old install. */
function withCurrentPaths(capture: SavedCapture): SavedCapture {
  const { depthIndexPath, ...files } = captureFiles(capture.captureId);
  return {
    ...capture,
    ...files,
    depthIndexPath: capture.depthIndexPath ? depthIndexPath : undefined,
  };
}

async function readIndex(): Promise<SavedCapture[]> {
  const info = await FileSystem.getInfoAsync(INDEX_FILE);
  if (!info.exists) {
    return [];
  }

  try {
    const raw = await FileSystem.readAsStringAsync(INDEX_FILE);
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isSavedCapture);
  } catch {
    return [];
  }
}

async function writeIndex(captures: SavedCapture[]): Promise<void> {
  await ensureCapturesRoot();
  await FileSystem.writeAsStringAsync(INDEX_FILE, JSON.stringify(captures, null, 2));
}

async function reconcileCaptures(): Promise<SavedCapture[]> {
  const indexed = await readIndex();
  // An indexed capture keeps its own record; only one without a save time needs the folder's.
  const known = new Set(indexed.filter((entry) => entry.savedAt).map((entry) => entry.captureId));
  const onDisk = await scanDiskCaptures(known);

  const byId = new Map<string, SavedCapture>();
  for (const capture of onDisk) {
    byId.set(capture.captureId, capture);
  }
  for (const capture of indexed) {
    const existing = byId.get(capture.captureId);
    byId.set(capture.captureId, {
      ...withCurrentPaths(capture),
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

// Saving a new take and recording the job of a sent one may overlap: one index write at a time.
let indexLock: Promise<unknown> = Promise.resolve();

function withIndexLock<T>(work: () => Promise<T>): Promise<T> {
  const next = indexLock.then(work, work);
  indexLock = next.catch(() => undefined);
  return next;
}

export async function listCaptures(): Promise<SavedCapture[]> {
  return withIndexLock(reconcileCaptures);
}

/** Keep a take that passed the check, so My maps shows it. */
export async function saveCapture(capture: CaptureResult): Promise<SavedCapture> {
  return withIndexLock(() => addCaptureToIndex(capture));
}

async function addCaptureToIndex(capture: CaptureResult): Promise<SavedCapture> {
  const saved: SavedCapture = {
    ...normalizeCaptureResult(capture),
    preflightOk: true,
    savedAt: new Date().toISOString(),
  };

  const captures = await reconcileCaptures();
  const withoutDuplicate = captures.filter((entry) => entry.captureId !== saved.captureId);
  withoutDuplicate.unshift(saved);
  await writeIndex(withoutDuplicate);
  return saved;
}

/** Remember which service job was built from a capture. */
export async function setCaptureJob(captureId: string, jobId: string): Promise<void> {
  assertValidCaptureId(captureId);
  if (!JOB_ID_PATTERN.test(jobId)) {
    throw new Error(`Invalid job id: "${jobId}"`);
  }
  await withIndexLock(async () => {
    const captures = await reconcileCaptures();
    await writeIndex(
      captures.map((entry) => (entry.captureId === captureId ? { ...entry, jobId } : entry)),
    );
  });
}

/** Forget the job of a capture: its map was deleted from the service. */
export async function clearCaptureJob(captureId: string): Promise<void> {
  assertValidCaptureId(captureId);
  await withIndexLock(async () => {
    const captures = await reconcileCaptures();
    await writeIndex(
      captures.map((entry) => {
        if (entry.captureId !== captureId) {
          return entry;
        }
        const { jobId: _deleted, ...rest } = entry;
        return rest;
      }),
    );
  });
}

export async function deleteCapture(captureId: string): Promise<void> {
  return withIndexLock(() => removeCaptureFromDisk(captureId));
}

async function removeCaptureFromDisk(captureId: string): Promise<void> {
  assertValidCaptureId(captureId);

  const captures = await reconcileCaptures();
  if (!captures.some((entry) => entry.captureId === captureId)) {
    throw new Error(`Capture "${captureId}" not found.`);
  }

  // The folder comes from the checked id, never from a path stored in the index.
  const { directory } = captureFiles(captureId);
  const directoryInfo = await FileSystem.getInfoAsync(directory);
  if (directoryInfo.exists) {
    await FileSystem.deleteAsync(directory, { idempotent: true });
  }

  // The shared zip and an upload zip left by an interrupted Build map hold the same video.
  const zipUris = [
    `${FileSystem.cacheDirectory}${captureId}.zip`,
    `${FileSystem.cacheDirectory}uploads/${captureId}.zip`,
  ];
  await Promise.all(zipUris.map((uri) => FileSystem.deleteAsync(uri, { idempotent: true })));

  await writeIndex(captures.filter((entry) => entry.captureId !== captureId));
}
