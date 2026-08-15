import { ZONE_CONSTANTS } from '@/lib/capture-zone-constants';

/**
 * Native parity reference:
 * - ios/ARCaptureManager.swift → CaptureZoneAnalyzer.mapZoneMaxM = 0.8
 * - android/.../CaptureZoneAnalyzer.kt → MAP_ZONE_MAX_M = 0.8f
 */
describe('capture-zone-constants parity', () => {
  it('matches native CaptureZoneAnalyzer thresholds', () => {
    expect(ZONE_CONSTANTS.MAP_ZONE_MAX_M).toBe(0.8);
    expect(ZONE_CONSTANTS.MAP_ZONE_SOFT_MAX_M).toBe(0.92);
    expect(ZONE_CONSTANTS.MIN_ORBIT_PATH_M).toBe(0.28);
    expect(ZONE_CONSTANTS.MIN_YAW_COVERAGE_DEG).toBe(90);
    expect(ZONE_CONSTANTS.RECOMMENDED_DURATION_MIN_SEC).toBe(10);
    expect(ZONE_CONSTANTS.RECOMMENDED_DURATION_MAX_SEC).toBe(30);
  });
});
