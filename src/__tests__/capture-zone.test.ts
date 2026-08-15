import {
  analyzeCaptureZone,
  formatCaptureZoneSummary,
  getPathLimitStatus,
  getSpanLimitStatus,
  getYawLimitStatus,
  MAP_ZONE_MAX_M,
  MAP_ZONE_SOFT_MAX_M,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
  validateCaptureZone,
  worstZoneLimitStatus,
  zoneLimitColor,
} from '@/lib/capture-zone';
import { makePoseFrame } from '@/__tests__/fixtures/poses';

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
    const tinyOrbit = analyzeCaptureZone([
      makePoseFrame(0, 0, 0, 0),
      makePoseFrame(1, 0.05, 0, 5),
    ]);

    const issues = validateCaptureZone(tinyOrbit, 5);
    const codes = issues.map((issue) => issue.code);

    expect(codes).toContain('orbit_too_small');
    expect(codes).toContain('yaw_too_limited');
    expect(codes).toContain('duration_short_for_zone');
  });

  it('flags zone that exceeds soft max span', () => {
    const wide = analyzeCaptureZone([
      makePoseFrame(0, -0.5, -0.5, 0),
      makePoseFrame(1, 0.5, 0.5, 45),
    ]);

    const issues = validateCaptureZone(wide, 15);
    expect(issues.some((issue) => issue.code === 'zone_too_large')).toBe(true);
    expect(wide.maxHorizontalSpanM).toBeGreaterThan(MAP_ZONE_SOFT_MAX_M);
  });

  it('formats summary and limit helpers', () => {
    const metrics = analyzeCaptureZone([
      makePoseFrame(0, 0, 0, 0),
      makePoseFrame(1, 0.3, 0.1, 45),
    ]);

    expect(formatCaptureZoneSummary(metrics)).toMatch(/Зона/);
    expect(getSpanLimitStatus(MAP_ZONE_MAX_M)).toBe('ok');
    expect(getSpanLimitStatus(MAP_ZONE_SOFT_MAX_M)).toBe('warn');
    expect(getSpanLimitStatus(MAP_ZONE_SOFT_MAX_M + 0.1)).toBe('over');
    expect(getPathLimitStatus(MIN_ORBIT_PATH_M)).toBe('ok');
    expect(getYawLimitStatus(MIN_YAW_COVERAGE_DEG)).toBe('ok');
    expect(worstZoneLimitStatus(['ok', 'warn', 'over'])).toBe('over');
    expect(zoneLimitColor('over')).toBe('#f44336');
  });
});
