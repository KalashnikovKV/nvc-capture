/** How the camera moved around the spot, measured from the camera poses. */
export interface CaptureZoneMetrics {
  pathLengthM: number;
  horizontalSpanXM: number;
  horizontalSpanZM: number;
  maxHorizontalSpanM: number;
  yawCoverageDeg: number;
}

/** A measured value against its limit: fine, near the limit, or past it. */
export const ZoneLimit = {
  Ok: 'ok',
  Warn: 'warn',
  Over: 'over',
} as const;

export type ZoneLimitStatus = (typeof ZoneLimit)[keyof typeof ZoneLimit];

export const CaptureWarningTone = {
  Info: 'info',
  Warn: 'warn',
  Error: 'error',
} as const;

export type CaptureWarningTone = (typeof CaptureWarningTone)[keyof typeof CaptureWarningTone];

/** The one live hint shown while a take is recorded. */
export interface CaptureWarning {
  id: string;
  message: string;
  tone: CaptureWarningTone;
}
