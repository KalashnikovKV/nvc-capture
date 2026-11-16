import * as FileSystem from 'expo-file-system/legacy';

import { t, type PreflightCode } from '@/res';

import {
  analyzeCaptureZone,
  formatCaptureZoneSummary,
  validateCaptureZone,
} from './captureZone';
import {
  findMaxPoseGap,
  hasUniqueTimestamps,
  isPosesDocument,
  MAX_POSE_GAP_SEC,
  MIN_DURATION_SEC,
  MIN_POSE_FRAMES,
  sortPoseFrames,
} from './poses';
import type { PreflightIssue, PreflightResult } from './types';

/** One line per advice: checks that give the same advice (too short, too few poses) show it once. */
function toIssues(codes: PreflightCode[]): PreflightIssue[] {
  const issues: PreflightIssue[] = [];
  for (const code of codes) {
    const message = t(`preflight.${code}`);
    if (!issues.some((issue) => issue.message === message)) {
      issues.push({ code, message });
    }
  }
  return issues;
}

export async function runPreflight(params: {
  videoPath: string;
  posesPath: string;
  durationSec: number;
  poseCount: number;
}): Promise<PreflightResult> {
  const codes: PreflightCode[] = [];
  let zoneSummary: string | undefined;

  const videoInfo = await FileSystem.getInfoAsync(params.videoPath);
  if (!videoInfo.exists) {
    codes.push('video_missing');
  }

  const posesInfo = await FileSystem.getInfoAsync(params.posesPath);
  if (!posesInfo.exists) {
    codes.push('poses_missing');
    return { ok: false, issues: toIssues(codes) };
  }

  if (params.durationSec < MIN_DURATION_SEC) {
    codes.push('duration_too_short');
  }

  if (params.poseCount < MIN_POSE_FRAMES) {
    codes.push('poses_too_few');
  }

  try {
    const raw = await FileSystem.readAsStringAsync(params.posesPath);
    const parsed: unknown = JSON.parse(raw);

    if (!isPosesDocument(parsed)) {
      codes.push('poses_invalid_schema');
      return { ok: false, issues: toIssues(codes) };
    }

    const frames = sortPoseFrames(parsed.frames);
    if (frames.length < MIN_POSE_FRAMES) {
      codes.push('poses_too_few');
    }

    if (!hasUniqueTimestamps(frames)) {
      codes.push('poses_duplicate_timestamps');
    }

    const firstTimestamp = frames[0]?.timestamp_sec ?? 0;
    const lastTimestamp = frames.at(-1)?.timestamp_sec ?? 0;

    if (firstTimestamp > 0.25) {
      codes.push('poses_start_gap');
    }

    if (Math.abs(lastTimestamp - params.durationSec) > 0.5) {
      codes.push('poses_end_gap');
    }

    if (findMaxPoseGap(frames) > MAX_POSE_GAP_SEC) {
      codes.push('poses_gap_too_large');
    }

    const zoneMetrics = analyzeCaptureZone(frames);
    zoneSummary = formatCaptureZoneSummary(zoneMetrics);
    codes.push(...validateCaptureZone(zoneMetrics, params.durationSec));
  } catch {
    codes.push('poses_read_failed');
  }

  return {
    ok: codes.length === 0,
    issues: toIssues(codes),
    zoneSummary,
  };
}
