import type { CaptureResult } from 'expo-nvc-capture';

import { captureRepository, type SavedCapture } from '@/lib/capture-repository';
import { runPreflight, type PreflightResult } from '@/lib/preflight';

export interface CaptureFlowResult {
  saved: SavedCapture;
  preflight: PreflightResult;
  // buildCommand: string;
}

// Мёртвый код: команда nvc build экраном не показывается.
// export function buildNvcCommand(captureId: string): string {
//   return `nvc build ${captureId}/video.mp4 --poses ${captureId}/poses.json --metadata ${captureId}/metadata.json --out ./map_artifact`;
// }

export async function finishCaptureRecording(
  stopRecording: () => Promise<CaptureResult>,
): Promise<CaptureFlowResult> {
  const capture = await stopRecording();
  const preflight = await runPreflight({
    videoPath: capture.videoPath,
    posesPath: capture.posesPath,
    durationSec: capture.durationSec,
    poseCount: capture.poseCount,
  });

  const saved = await captureRepository.saveCapture(capture, preflight.ok);

  return {
    saved,
    preflight,
    // buildCommand: buildNvcCommand(capture.captureId),
  };
}
