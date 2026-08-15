import type { CaptureStatusEvent } from 'expo-nvc-capture';

import {
  getLiveCaptureWarning,
  localizePreflightMessage,
} from '@/lib/capture-hints';
import { MAP_ZONE_LABEL } from '@/lib/capture-zone';

function makeStatus(overrides: Partial<CaptureStatusEvent> = {}): CaptureStatusEvent {
  return {
    isRecording: false,
    durationSec: 0,
    poseCount: 0,
    trackingState: 'normal',
    ...overrides,
  };
}

describe('capture-hints', () => {
  it('does not show pre-recording placement hints', () => {
    expect(getLiveCaptureWarning(makeStatus({ zonePlaced: true }))).toBeNull();
  });

  it('warns when user is too far from zone center during recording', () => {
    const warning = getLiveCaptureWarning(
      makeStatus({
        isRecording: true,
        durationSec: 6,
        distanceFromZoneCenterM: 2,
      }),
    );

    expect(warning?.id).toBe('too-far-from-zone');
  });

  it('warns when zone span is too large during recording', () => {
    const warning = getLiveCaptureWarning(
      makeStatus({
        isRecording: true,
        durationSec: 8,
        zone: {
          pathLengthM: 0.5,
          horizontalSpanXM: 1.2,
          horizontalSpanZM: 0.4,
          maxHorizontalSpanM: 1.2,
          yawCoverageDeg: 120,
        },
      }),
    );

    expect(warning?.id).toBe('zone-too-large');
    expect(warning?.message).toContain(MAP_ZONE_LABEL);
  });

  it('localizes known preflight codes', () => {
    expect(localizePreflightMessage('video_missing', 'fallback')).toBe('Видеофайл не найден.');
    expect(localizePreflightMessage('unknown_code', 'fallback')).toBe('fallback');
  });
});
