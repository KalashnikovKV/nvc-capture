import type { CaptureResult } from 'expo-nvc-capture';

import type { SavedCapture } from './types';

export const CAPTURE_ID_PATTERN = /^capture_\d{4}-\d{2}-\d{2}_\d{6}$/;
export const JOB_ID_PATTERN = /^job_[0-9a-f]{12}$/;

export function assertValidCaptureId(captureId: string): void {
  if (!CAPTURE_ID_PATTERN.test(captureId)) {
    throw new Error(`Invalid capture id: "${captureId}"`);
  }
}

export function normalizeCaptureResult(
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

function isJobId(value: unknown): boolean {
  return typeof value === 'string' && JOB_ID_PATTERN.test(value);
}

export function isSavedCapture(value: unknown): value is SavedCapture {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const entry = value as Partial<SavedCapture>;
  return (
    typeof entry.captureId === 'string' &&
    CAPTURE_ID_PATTERN.test(entry.captureId) &&
    typeof entry.directory === 'string' &&
    typeof entry.videoPath === 'string' &&
    typeof entry.posesPath === 'string' &&
    typeof entry.metadataPath === 'string' &&
    typeof entry.durationSec === 'number' &&
    Number.isFinite(entry.durationSec) &&
    typeof entry.poseCount === 'number' &&
    Number.isFinite(entry.poseCount) &&
    typeof entry.preflightOk === 'boolean' &&
    typeof entry.savedAt === 'string' &&
    (entry.jobId === undefined || isJobId(entry.jobId))
  );
}
