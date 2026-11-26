// ------------------------------------------------------------------------------ layout

export const Spacing = {
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
} as const;

/** Height of the tab bar pill itself, without the home-indicator inset. */
export const CAPTURE_TAB_BAR_BODY = 64;

// ------------------------------------------------------------------------------ capture zone

// The side of the zone square: the green guide and the zone anchor of the native
// CaptureZoneAnalyzer (modules/expo-nvc-capture/ios/ARCaptureManager.swift) use the same 0.8 m.
export const MAP_ZONE_MAX_M = 0.8;
export const MAP_ZONE_LABEL = '80×80 cm';

/** Farther than this from the centre of the spot, the phone is no longer walking around it. */
export const MAX_DISTANCE_FROM_ZONE_M = 1.3;

/**
 * The phone's own path around the spot spans at most twice that. It is not the size of the zone:
 * walking around an 80 cm spot about 0.6 m away, the phone's path is 1.3–2 m across (the sample
 * captures S1 and S2: 1.34 m). A wider path means the walk has left the spot.
 */
export const MAX_WALK_SPAN_M = 2 * MAX_DISTANCE_FROM_ZONE_M;

export const MIN_ORBIT_PATH_M = 0.28;
export const MIN_YAW_COVERAGE_DEG = 90;

export const RECOMMENDED_DURATION_MIN_SEC = 10;
export const RECOMMENDED_DURATION_MAX_SEC = 30;
export const MAX_RECORDING_DURATION_SEC = RECOMMENDED_DURATION_MAX_SEC;

// ------------------------------------------------------------------------------ pairing

// What the computer's sign-in page shows: a QR code with nvcmaps://pair?s=<secret> and an
// 8-character code from these letters and digits (no 0, O, 1, I), shown as KQ7P-4XHM.
export const PAIRING_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PAIRING_CODE_LENGTH = 8;
export const PAIRING_QR_PATTERN = /^nvcmaps:\/\/pair\?s=[A-Za-z0-9_-]{32,64}$/;

/** After a failed check, the camera ignores the same QR code for this long. */
export const RESCAN_PAUSE_MS = 3000;

// ------------------------------------------------------------------------------ service

/**
 * The capture terms the user accepts on first launch (own place or the owner's permission, no
 * people, documents or screens in the frame), by the date of their text. A new date asks again.
 * The service keeps the accepted date with each capture; the web client uses the same date.
 */
export const TERMS_VERSION = '2026-11-26';

/** Keychain item that holds the device key (this device only). */
export const DEVICE_KEY_ITEM = 'nvc.device-key';

/** A JSON call that takes longer is treated as a hung service. */
export const REQUEST_TIMEOUT_MS = 15_000;

/** While a map is queued or building, My maps asks the service again this often. */
export const JOB_POLL_MS = 5000;

/** "Updated 20 s ago" is redrawn this often. */
export const AGO_TICK_MS = 10_000;
