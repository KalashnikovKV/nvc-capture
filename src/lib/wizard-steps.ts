import type { CaptureStatusEvent, TrackingReasonCode } from 'expo-nvc-capture';

import { t } from '@/i18n';
import { resolveTrackingReasonCode } from '@/lib/tracking-reasons';
// Мёртвый код: чеклист больше не рисуется, пороги зоны живут в capture-zone.
// import {
//   getPathLimitStatus,
//   getSpanLimitStatus,
//   getYawLimitStatus,
//   MIN_ORBIT_PATH_M,
//   MIN_YAW_COVERAGE_DEG,
//   RECOMMENDED_DURATION_MAX_SEC,
//   RECOMMENDED_DURATION_MIN_SEC,
// } from '@/lib/capture-zone';

export type WizardStepId = 'find-zone' | 'ready-to-record' | 'recording' | 'review';

export interface WizardStepDefinition {
  id: WizardStepId;
  label: string;
}

export const WIZARD_STEPS: WizardStepDefinition[] = [
  { id: 'find-zone', label: t('wizard.steps.findZone') },
  { id: 'ready-to-record', label: t('wizard.steps.readyToRecord') },
  { id: 'recording', label: t('wizard.steps.recording') },
  { id: 'review', label: t('wizard.steps.review') },
];

// export interface ChecklistItem {
//   id: string;
//   label: string;
//   done: boolean;
//   hint?: string;
// }

export function getActiveWizardStep(
  status: CaptureStatusEvent,
  isReviewing: boolean,
): WizardStepId {
  if (isReviewing) {
    return 'review';
  }
  if (status.isRecording) {
    return 'recording';
  }
  if (status.zonePlaced !== false && status.trackingState !== 'notAvailable') {
    return 'ready-to-record';
  }
  return 'find-zone';
}

export function getWizardStepIndex(stepId: WizardStepId): number {
  return WIZARD_STEPS.findIndex((step) => step.id === stepId);
}

function trackingCode(status: CaptureStatusEvent): TrackingReasonCode {
  return resolveTrackingReasonCode(status.trackingReasonCode, status.trackingReason);
}

export function getStepHint(stepId: WizardStepId, status: CaptureStatusEvent): string {
  switch (stepId) {
    case 'find-zone':
      if (status.trackingState === 'notAvailable') {
        return t('wizard.hints.arStarting');
      }
      if (status.trackingState === 'limited') {
        switch (trackingCode(status)) {
          case 'initializing':
          case 'starting':
          case 'waiting_preview':
            return t('wizard.hints.arInitializing');
          case 'insufficient_features':
            return t('wizard.hints.needTexture');
          case 'excessive_motion':
            return t('wizard.hints.tooFast');
          default:
            return t('wizard.hints.findSurface');
        }
      }
      return t('wizard.hints.aimAtZone');
    case 'ready-to-record':
      return '';
    case 'recording':
      return t('wizard.hints.orbitZone');
    case 'review':
      return t('wizard.hints.reviewing');
  }
}

// Мёртвый код: чеклист на камере больше не показывается.
// export function getRecordingChecklist(status: CaptureStatusEvent): ChecklistItem[] {
//   const zone = status.zone;
//   const durationOk =
//     status.durationSec >= RECOMMENDED_DURATION_MIN_SEC &&
//     status.durationSec <= RECOMMENDED_DURATION_MAX_SEC;
//   const durationStarted = status.durationSec >= 5;
//
//   if (!zone) {
//     return [
//       {
//         id: 'duration',
//         label: t('wizard.checklist.duration', {
//           min: RECOMMENDED_DURATION_MIN_SEC,
//           max: RECOMMENDED_DURATION_MAX_SEC,
//         }),
//         done: durationOk,
//         hint: `${status.durationSec.toFixed(0)} ${t('common.sec')}`,
//       },
//       {
//         id: 'orbit',
//         label: t('wizard.checklist.orbit'),
//         done: false,
//         hint: t('wizard.checklist.orbitHint'),
//       },
//       {
//         id: 'angles',
//         label: t('wizard.checklist.angles'),
//         done: false,
//         hint: t('wizard.checklist.anglesNeed', { deg: MIN_YAW_COVERAGE_DEG }),
//       },
//     ];
//   }
//
//   const pathOk = getPathLimitStatus(zone.pathLengthM) === 'ok';
//   const yawOk = getYawLimitStatus(zone.yawCoverageDeg) === 'ok';
//   const spanOk = getSpanLimitStatus(zone.maxHorizontalSpanM) !== 'over';
//
//   return [
//     {
//       id: 'duration',
//       label: t('wizard.checklist.duration', {
//         min: RECOMMENDED_DURATION_MIN_SEC,
//         max: RECOMMENDED_DURATION_MAX_SEC,
//       }),
//       done: durationOk,
//       hint: `${status.durationSec.toFixed(0)} ${t('common.sec')}`,
//     },
//     {
//       id: 'orbit',
//       label: t('wizard.checklist.orbit'),
//       done: pathOk,
//       hint: pathOk
//         ? t('wizard.checklist.orbitGreat', { m: zone.pathLengthM.toFixed(1) })
//         : t('wizard.checklist.orbitProgress', {
//             current: zone.pathLengthM.toFixed(1),
//             target: MIN_ORBIT_PATH_M.toFixed(1),
//           }),
//     },
//     {
//       id: 'angles',
//       label: t('wizard.checklist.angles'),
//       done: yawOk,
//       hint: yawOk
//         ? t('wizard.checklist.anglesGreat', { deg: Math.round(zone.yawCoverageDeg) })
//         : t('wizard.checklist.anglesProgress', {
//             current: Math.round(zone.yawCoverageDeg),
//             target: MIN_YAW_COVERAGE_DEG,
//           }),
//     },
//     {
//       id: 'zone-size',
//       label: t('wizard.checklist.zoneSize'),
//       done: spanOk && durationStarted,
//       hint: spanOk
//         ? t('wizard.checklist.zoneSpan', { m: zone.maxHorizontalSpanM.toFixed(1) })
//         : t('wizard.checklist.zoneTooWide', { m: zone.maxHorizontalSpanM.toFixed(1) }),
//     },
//   ];
// }
//
export function getTrackingStatusLabel(
  state: CaptureStatusEvent['trackingState'],
  reasonCode?: TrackingReasonCode,
  legacyReason?: string,
): {
  label: string;
  tone: 'ok' | 'warn' | 'error';
} {
  switch (state) {
    case 'normal':
      return { label: t('wizard.tracking.ready'), tone: 'ok' };
    case 'limited': {
      switch (resolveTrackingReasonCode(reasonCode, legacyReason)) {
        case 'initializing':
        case 'starting':
        case 'waiting_preview':
          return { label: t('wizard.tracking.starting'), tone: 'warn' };
        case 'excessive_motion':
          return { label: t('wizard.tracking.slowDown'), tone: 'warn' };
        case 'insufficient_features':
          return { label: t('wizard.tracking.needTexture'), tone: 'warn' };
        case 'relocalizing':
          return { label: t('wizard.tracking.recovering'), tone: 'warn' };
        default:
          return { label: t('wizard.tracking.limited'), tone: 'warn' };
      }
    }
    default:
      if (resolveTrackingReasonCode(reasonCode, legacyReason) === 'permission_denied') {
        return { label: t('wizard.tracking.permissionDenied'), tone: 'error' };
      }
      return { label: t('wizard.tracking.unavailable'), tone: 'error' };
  }
}
