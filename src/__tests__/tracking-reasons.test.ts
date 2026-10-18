import { resolveTrackingReasonCode } from '@/lib/tracking-reasons';

describe('tracking-reasons', () => {
  it('prefers explicit reason codes', () => {
    expect(resolveTrackingReasonCode('excessive_motion', 'legacy text')).toBe('excessive_motion');
  });

  it('maps legacy free-text reasons', () => {
    expect(resolveTrackingReasonCode(undefined, undefined)).toBe('');
    expect(resolveTrackingReasonCode(undefined, 'AR session is initializing')).toBe('initializing');
    expect(resolveTrackingReasonCode(undefined, 'Point camera at textured surfaces')).toBe(
      'insufficient_features',
    );
    expect(resolveTrackingReasonCode(undefined, 'Move slower')).toBe('excessive_motion');
    expect(resolveTrackingReasonCode(undefined, 'Relocalizing')).toBe('relocalizing');
    expect(resolveTrackingReasonCode(undefined, 'Camera permission denied')).toBe('permission_denied');
    expect(resolveTrackingReasonCode(undefined, 'Tracking paused')).toBe('tracking_paused');
    expect(resolveTrackingReasonCode(undefined, 'Tracking stopped')).toBe('unavailable');
    expect(resolveTrackingReasonCode(undefined, 'Waiting for preview')).toBe('waiting_preview');
    expect(resolveTrackingReasonCode(undefined, 'The view is hidden')).toBe('preview_hidden');
    expect(resolveTrackingReasonCode(undefined, 'Something else')).toBe('limited_unknown');
  });
});
