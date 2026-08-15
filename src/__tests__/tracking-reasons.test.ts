import { resolveTrackingReasonCode } from '@/lib/tracking-reasons';

describe('tracking-reasons', () => {
  it('prefers explicit reason codes', () => {
    expect(resolveTrackingReasonCode('excessive_motion', 'legacy text')).toBe('excessive_motion');
  });

  it('maps legacy free-text reasons', () => {
    expect(resolveTrackingReasonCode(undefined, 'Point camera at textured surfaces')).toBe(
      'insufficient_features',
    );
    expect(resolveTrackingReasonCode(undefined, 'Move slower')).toBe('excessive_motion');
    expect(resolveTrackingReasonCode(undefined, 'Camera permission denied')).toBe('permission_denied');
  });
});
