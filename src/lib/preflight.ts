import * as FileSystem from 'expo-file-system/legacy';

import {
  analyzeCaptureZone,
  formatCaptureZoneSummary,
  validateCaptureZone,
} from '@/lib/capture-zone';
import { localizePreflightMessage } from '@/lib/capture-hints';
import {
  findMaxPoseGap,
  hasUniqueTimestamps,
  isPosesDocument,
  MAX_POSE_GAP_SEC,
  MIN_DURATION_SEC,
  MIN_POSE_FRAMES,
  sortPoseFrames,
} from '@/lib/poses';

export interface PreflightIssue {
  code: string;
  message: string;
}

export interface PreflightResult {
  ok: boolean;
  issues: PreflightIssue[];
  zoneSummary?: string;
}

function issue(code: string, message: string): PreflightIssue {
  return { code, message: localizePreflightMessage(code, message) };
}

export async function runPreflight(params: {
  videoPath: string;
  posesPath: string;
  durationSec: number;
  poseCount: number;
}): Promise<PreflightResult> {
  const issues: PreflightIssue[] = [];
  let zoneSummary: string | undefined;

  const videoInfo = await FileSystem.getInfoAsync(params.videoPath);
  if (!videoInfo.exists) {
    issues.push(issue('video_missing', 'Video file is missing.'));
  }

  const posesInfo = await FileSystem.getInfoAsync(params.posesPath);
  if (!posesInfo.exists) {
    issues.push(issue('poses_missing', 'poses.json is missing.'));
    return { ok: false, issues };
  }

  if (params.durationSec < MIN_DURATION_SEC) {
    issues.push(
      issue('duration_too_short', `Recording must be at least ${MIN_DURATION_SEC} seconds.`),
    );
  }

  if (params.poseCount < MIN_POSE_FRAMES) {
    issues.push(
      issue('poses_too_few', `Need at least ${MIN_POSE_FRAMES} pose frames.`),
    );
  }

  try {
    const raw = await FileSystem.readAsStringAsync(params.posesPath);
    const parsed: unknown = JSON.parse(raw);

    if (!isPosesDocument(parsed)) {
      issues.push(issue('poses_invalid_schema', 'poses.json does not match schema 1.0.0.'));
      return { ok: false, issues };
    }

    const frames = sortPoseFrames(parsed.frames);
    if (frames.length < MIN_POSE_FRAMES) {
      issues.push(
        issue('poses_too_few', `Need at least ${MIN_POSE_FRAMES} pose frames.`),
      );
    }

    if (!hasUniqueTimestamps(frames)) {
      issues.push(issue('poses_duplicate_timestamps', 'Pose timestamps must be unique.'));
    }

    const firstTimestamp = frames[0]?.timestamp_sec ?? 0;
    const lastTimestamp = frames.at(-1)?.timestamp_sec ?? 0;

    if (firstTimestamp > 0.25) {
      issues.push(issue('poses_start_gap', 'Poses must start near t=0 relative to video.'));
    }

    if (Math.abs(lastTimestamp - params.durationSec) > 0.5) {
      issues.push(issue('poses_end_gap', 'Poses must cover the full video duration.'));
    }

    const maxGap = findMaxPoseGap(frames);
    if (maxGap > MAX_POSE_GAP_SEC) {
      issues.push(
        issue(
          'poses_gap_too_large',
          `Largest pose gap is ${maxGap.toFixed(2)}s (max ${MAX_POSE_GAP_SEC}s). Reshoot.`,
        ),
      );
    }

    const zoneMetrics = analyzeCaptureZone(frames);
    zoneSummary = formatCaptureZoneSummary(zoneMetrics);
    issues.push(...validateCaptureZone(zoneMetrics, params.durationSec));
  } catch {
    issues.push(issue('poses_read_failed', 'Could not read poses.json.'));
  }

  return {
    ok: issues.length === 0,
    issues,
    zoneSummary,
  };
}
