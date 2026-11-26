import { makePoseFrame } from '../fixtures/poses';
import {
  analyzeCaptureZone,
  formatCaptureZoneSummary,
  getPathLimitStatus,
  getSpanLimitStatus,
  getYawLimitStatus,
  validateCaptureZone,
} from '@/data/captureZone';
import { MAX_WALK_SPAN_M, MIN_ORBIT_PATH_M, MIN_YAW_COVERAGE_DEG } from '@/res';

describe('capture-zone', () => {
  it('returns zero metrics for empty frames', () => {
    expect(analyzeCaptureZone([])).toEqual({
      pathLengthM: 0,
      horizontalSpanXM: 0,
      horizontalSpanZM: 0,
      maxHorizontalSpanM: 0,
      yawCoverageDeg: 0,
    });
  });

  it('computes path length and span for orbiting frames', () => {
    const frames = [
      makePoseFrame(0, 0, 0, 0),
      makePoseFrame(1, 0.2, 0, 30),
      makePoseFrame(2, 0.2, 0.2, 60),
      makePoseFrame(3, 0, 0.2, 90),
    ];

    const metrics = analyzeCaptureZone(frames);

    expect(metrics.pathLengthM).toBeGreaterThan(MIN_ORBIT_PATH_M);
    expect(metrics.maxHorizontalSpanM).toBeCloseTo(0.2, 1);
    expect(metrics.yawCoverageDeg).toBeCloseTo(MIN_YAW_COVERAGE_DEG, 5);
  });

  it('flags orbit, yaw, zone size and short duration issues', () => {
    const tinyOrbit = analyzeCaptureZone([makePoseFrame(0, 0, 0, 0), makePoseFrame(1, 0.05, 0, 5)]);

    const codes = validateCaptureZone(tinyOrbit, 5);

    expect(codes).toContain('orbit_too_small');
    expect(codes).toContain('yaw_too_limited');
    expect(codes).toContain('duration_short_for_zone');
  });

  it('flags a walk that has left the spot', () => {
    const wide = analyzeCaptureZone([
      makePoseFrame(0, -1.5, -1.5, 0),
      makePoseFrame(1, 1.5, 1.5, 45),
    ]);

    expect(validateCaptureZone(wide, 15)).toContain('zone_too_large');
    expect(wide.maxHorizontalSpanM).toBeGreaterThan(MAX_WALK_SPAN_M);
  });

  it('accepts a walk all the way around an 80 cm spot', () => {
    // 0.65 m from the centre, as in the sample captures: the phone's path is 1.3 m across,
    // wider than the zone itself, and that is how the spot is meant to be filmed.
    const orbit = Array.from({ length: 37 }, (_, step) => {
      const angle = (step / 36) * 2 * Math.PI;
      return makePoseFrame(step * 0.5, 0.65 * Math.cos(angle), 0.65 * Math.sin(angle), step * 10);
    });
    const metrics = analyzeCaptureZone(orbit);

    expect(metrics.maxHorizontalSpanM).toBeCloseTo(1.3, 1);
    expect(validateCaptureZone(metrics, 18)).toEqual([]);
    expect(getSpanLimitStatus(metrics.maxHorizontalSpanM)).toBe('ok');
  });

  it('formats summary and limit helpers', () => {
    const metrics = analyzeCaptureZone([makePoseFrame(0, 0, 0, 0), makePoseFrame(1, 0.3, 0.1, 45)]);

    expect(formatCaptureZoneSummary(metrics)).toMatch(/^Walk 0\.30 m across · path/);
    expect(getSpanLimitStatus(MAX_WALK_SPAN_M)).toBe('ok');
    expect(getSpanLimitStatus(MAX_WALK_SPAN_M + 0.1)).toBe('over');
    expect(getPathLimitStatus(MIN_ORBIT_PATH_M)).toBe('ok');
    expect(getYawLimitStatus(MIN_YAW_COVERAGE_DEG)).toBe('ok');
    // expect(worstZoneLimitStatus(['ok', 'warn', 'over'])).toBe('over');
    // expect(zoneLimitColor('over')).toBe('#f44336');
  });
});
