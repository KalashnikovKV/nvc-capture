import * as FileSystem from 'expo-file-system/legacy';

import type { CaptureResult } from 'expo-nvc-capture';

import { captureRepository } from './captureRepository';
import { CAPTURE_ID_PATTERN, normalizeCaptureResult } from './captureRecords';
import { runPreflight } from './preflight';
import type { CaptureFlowResult } from './types';

/** Delete the files of a take: only ever its own folder inside captures/. */
async function deleteTakeFolder(capture: CaptureResult): Promise<void> {
  const directory = capture.directory.replace(/\/+$/, '');
  const isOwnFolder =
    CAPTURE_ID_PATTERN.test(capture.captureId) &&
    directory.endsWith(`/captures/${capture.captureId}`);
  if (isOwnFolder) {
    await FileSystem.deleteAsync(directory, { idempotent: true });
  }
}

/**
 * Stop the take and check it. A good take is kept for My maps. A take that cannot make a map is
 * deleted at once (My maps never shows it); the result sheet says why and how to scan again.
 */
export async function finishCaptureRecording(
  stopRecording: () => Promise<CaptureResult>,
): Promise<CaptureFlowResult> {
  const take = await stopRecording();
  let preflight;
  try {
    preflight = await runPreflight({
      videoPath: take.videoPath,
      posesPath: take.posesPath,
      durationSec: take.durationSec,
      poseCount: take.poseCount,
    });
  } catch (error) {
    await deleteTakeFolder(take).catch(() => undefined);
    throw error;
  }

  if (!preflight.ok) {
    await deleteTakeFolder(take);
    return {
      capture: {
        ...normalizeCaptureResult(take),
        preflightOk: false,
        savedAt: new Date().toISOString(),
      },
      preflight,
    };
  }

  try {
    return { capture: await captureRepository.saveCapture(take), preflight };
  } catch (error) {
    // Not saved: the folder would stay on disk, hidden from My maps.
    await deleteTakeFolder(take).catch(() => undefined);
    throw error;
  }
}

/** Cancel: stop the take and delete its files; it never reaches My maps. */
export async function discardCaptureRecording(
  stopRecording: () => Promise<CaptureResult>,
): Promise<void> {
  // When the AR module cannot save a take it deletes the folder itself: nothing is left to do.
  const take = await stopRecording().catch(() => null);
  if (take) {
    await deleteTakeFolder(take);
  }
}
