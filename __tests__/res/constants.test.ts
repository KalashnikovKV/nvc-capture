import {
  MAP_ZONE_MAX_M,
  MAP_ZONE_SOFT_MAX_M,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
  RECOMMENDED_DURATION_MAX_SEC,
  RECOMMENDED_DURATION_MIN_SEC,
} from '@/res';

/**
 * Native parity reference:
 * - ios/ARCaptureManager.swift → CaptureZoneAnalyzer.mapZoneMaxM = 0.8
 * - android/.../CaptureZoneAnalyzer.kt → MAP_ZONE_MAX_M = 0.8f
 */
describe('zone constants parity', () => {
  it('matches native CaptureZoneAnalyzer thresholds', () => {
    expect(MAP_ZONE_MAX_M).toBe(0.8);
    expect(MAP_ZONE_SOFT_MAX_M).toBe(0.92);
    expect(MIN_ORBIT_PATH_M).toBe(0.28);
    expect(MIN_YAW_COVERAGE_DEG).toBe(90);
    expect(RECOMMENDED_DURATION_MIN_SEC).toBe(10);
    expect(RECOMMENDED_DURATION_MAX_SEC).toBe(30);
  });
});
