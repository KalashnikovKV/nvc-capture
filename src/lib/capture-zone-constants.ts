/**
 * Shared capture zone thresholds.
 * Keep in sync with native CaptureZoneAnalyzer:
 * - modules/expo-nvc-capture/ios/ARCaptureManager.swift
 * - modules/expo-nvc-capture/android/.../CaptureZoneAnalyzer.kt
 */
export const MAP_ZONE_MAX_M = 0.8;
export const MAP_ZONE_SOFT_MAX_M = 0.92;
export const MAP_ZONE_LABEL = '80×80 см';

export const MIN_ORBIT_PATH_M = 0.28;
export const MIN_YAW_COVERAGE_DEG = 90;

export const RECOMMENDED_DURATION_MIN_SEC = 10;
export const RECOMMENDED_DURATION_MAX_SEC = 30;
export const MAX_RECORDING_DURATION_SEC = RECOMMENDED_DURATION_MAX_SEC;

export const ZONE_CONSTANTS = {
  MAP_ZONE_MAX_M,
  MAP_ZONE_SOFT_MAX_M,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
  RECOMMENDED_DURATION_MIN_SEC,
  RECOMMENDED_DURATION_MAX_SEC,
} as const;
