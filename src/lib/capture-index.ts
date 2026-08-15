import * as FileSystem from 'expo-file-system/legacy';

import type { CaptureResult } from 'expo-nvc-capture';

import {
  assertValidCaptureId,
  isSavedCapture,
  normalizeCaptureResult,
  type SavedCapture,
} from '@/lib/capture-types';
import { CAPTURES_ROOT, ensureCapturesRoot, scanDiskCaptures } from '@/lib/capture-storage';

const INDEX_FILE = `${CAPTURES_ROOT}/index.json`;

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
  assertValidCaptureId(captureId);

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
