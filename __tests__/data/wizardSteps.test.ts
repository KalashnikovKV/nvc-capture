import type { CaptureStatusEvent, TrackingReasonCode } from 'expo-nvc-capture';

import {
  getActiveWizardStep,
  getStepHint,
  getTrackingStatusLabel,
  getWizardStepIndex,
} from '@/data/wizardSteps';
import { t } from '@/res';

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
    expect(
      getActiveWizardStep(makeStatus({ trackingState: 'normal', zonePlaced: true }), false),
    ).toBe('ready-to-record');
    expect(getActiveWizardStep(makeStatus({ isRecording: true }), false)).toBe('recording');
    expect(getActiveWizardStep(makeStatus(), true)).toBe('review');
  });

  it('returns localized hints for each step', () => {
    expect(getStepHint('find-zone', makeStatus({ trackingState: 'notAvailable' }))).toMatch(/AR/);
    expect(getStepHint('recording', makeStatus({ isRecording: true }))).toMatch(/[Ww]alk/);
    expect(getWizardStepIndex('recording')).toBe(2);
  });

  // it('builds recording checklist from zone metrics', () => {
  //   const checklist = getRecordingChecklist(...)
  // });

  it('maps tracking states to labels', () => {
    expect(getTrackingStatusLabel('normal').tone).toBe('ok');
    expect(getTrackingStatusLabel('limited', 'excessive_motion').label).toBe('Slow down');
    expect(getTrackingStatusLabel('notAvailable', 'permission_denied').label).toBe(
      'No camera access',
    );
    expect(getTrackingStatusLabel('notAvailable').tone).toBe('error');
  });

  it.each([
    ['initializing', 'wizard.hints.arInitializing'],
    ['waiting_preview', 'wizard.hints.arInitializing'],
    ['insufficient_features', 'wizard.hints.needTexture'],
    ['excessive_motion', 'wizard.hints.tooFast'],
    ['relocalizing', 'wizard.hints.findSurface'],
  ] as const)('says what to do while AR is limited by %s', (reason, hint) => {
    const status = makeStatus({ trackingState: 'limited', trackingReasonCode: reason });
    expect(getStepHint('find-zone', status)).toBe(t(hint));
  });

  it('says what to do at each step', () => {
    expect(getStepHint('find-zone', makeStatus())).toBe(t('wizard.hints.aimAtZone'));
    expect(getStepHint('ready-to-record', makeStatus())).toBe(t('wizard.hints.readyToRecord'));
    expect(getStepHint('recording', makeStatus({ isRecording: true, durationSec: 10 }))).toBe(
      t('wizard.hints.canStop'),
    );
    expect(getStepHint('review', makeStatus())).toBe(t('wizard.hints.reviewing'));
  });

  it.each<[TrackingReasonCode | undefined, string]>([
    ['initializing', 'AR starting'],
    ['waiting_preview', 'AR starting'],
    ['excessive_motion', 'Slow down'],
    ['insufficient_features', 'Needs texture'],
    ['relocalizing', 'AR recovering'],
    [undefined, 'AR limited'],
  ])('labels AR limited by %s', (reason, label) => {
    expect(getTrackingStatusLabel('limited', reason)).toEqual({ label, tone: 'warn' });
  });

  it('uses reason codes for step hints', () => {
    expect(
      getStepHint(
        'find-zone',
        makeStatus({ trackingState: 'limited', trackingReasonCode: 'insufficient_features' }),
      ),
    ).toMatch(/textured/);
  });
});
