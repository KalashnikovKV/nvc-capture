import type { CaptureStatusEvent } from 'expo-nvc-capture';

import {
  getActiveWizardStep,
  getRecordingChecklist,
  getStepHint,
  getTrackingStatusLabel,
  getWizardStepIndex,
} from '@/lib/wizard-steps';

function makeStatus(overrides: Partial<CaptureStatusEvent> = {}): CaptureStatusEvent {
  return {
    isRecording: false,
    durationSec: 0,
    poseCount: 0,
    trackingState: 'normal',
    ...overrides,
  };
}

describe('wizard-steps', () => {
  it('derives wizard step from status', () => {
    expect(getActiveWizardStep(makeStatus({ zonePlaced: false }), false)).toBe('find-zone');
    expect(getActiveWizardStep(makeStatus({ trackingState: 'normal', zonePlaced: true }), false)).toBe(
      'ready-to-record',
    );
    expect(getActiveWizardStep(makeStatus({ isRecording: true }), false)).toBe('recording');
    expect(getActiveWizardStep(makeStatus(), true)).toBe('review');
  });

  it('returns localized hints for each step', () => {
    expect(getStepHint('find-zone', makeStatus({ trackingState: 'notAvailable' }))).toMatch(/AR/);
    expect(getStepHint('recording', makeStatus({ isRecording: true }))).toMatch(/обойдите/);
    expect(getWizardStepIndex('recording')).toBe(2);
  });

  it('builds recording checklist from zone metrics', () => {
    const checklist = getRecordingChecklist(
      makeStatus({
        isRecording: true,
        durationSec: 12,
        zone: {
          pathLengthM: 0.35,
          horizontalSpanXM: 0.5,
          horizontalSpanZM: 0.4,
          maxHorizontalSpanM: 0.5,
          yawCoverageDeg: 120,
        },
      }),
    );

    expect(checklist.every((item) => item.done)).toBe(true);
  });

  it('maps tracking states to labels', () => {
    expect(getTrackingStatusLabel('normal').tone).toBe('ok');
    expect(getTrackingStatusLabel('limited', 'excessive_motion').label).toBe('Замедлитесь');
    expect(getTrackingStatusLabel('notAvailable', 'permission_denied').label).toBe(
      'Нет доступа к камере',
    );
    expect(getTrackingStatusLabel('notAvailable').tone).toBe('error');
  });

  it('uses reason codes for step hints', () => {
    expect(
      getStepHint(
        'find-zone',
        makeStatus({ trackingState: 'limited', trackingReasonCode: 'insufficient_features' }),
      ),
    ).toMatch(/текстур/);
  });
});
