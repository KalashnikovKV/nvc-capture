import type { TrackingReasonCode } from 'expo-nvc-capture';

/** Resolve a stable reason code, falling back to legacy free-text reasons from older native builds. */
export function resolveTrackingReasonCode(
  code: TrackingReasonCode | undefined,
  legacyReason?: string,
): TrackingReasonCode {
  if (code) {
    return code;
  }

  const normalized = legacyReason?.toLowerCase() ?? '';
  if (!normalized) {
    return '';
  }
  if (normalized.includes('initializ') || normalized.includes('starting')) {
    return 'initializing';
  }
  if (normalized.includes('motion') || normalized.includes('slower')) {
    return 'excessive_motion';
  }
  if (normalized.includes('textured') || normalized.includes('features')) {
    return 'insufficient_features';
  }
  if (normalized.includes('relocaliz')) {
    return 'relocalizing';
  }
  if (normalized.includes('permission')) {
    return 'permission_denied';
  }
  if (normalized.includes('paused')) {
    return 'tracking_paused';
  }
  if (normalized.includes('stopped') || normalized.includes('unavailable')) {
    return 'unavailable';
  }
  if (normalized.includes('preview') || normalized.includes('waiting')) {
    return 'waiting_preview';
  }
  if (normalized.includes('hidden')) {
    return 'preview_hidden';
  }
  return 'limited_unknown';
}
