import type { CaptureStatusEvent, TrackingReasonCode } from 'expo-nvc-capture';

import { RECOMMENDED_DURATION_MIN_SEC, t } from '@/res';

import {
  TrackingTone,
  WizardStep,
  type TrackingStatus,
  type WizardStepDefinition,
  type WizardStepId,
} from './types';

export const WIZARD_STEPS: WizardStepDefinition[] = [
  { id: WizardStep.FindZone, label: t('wizard.steps.findZone') },
  { id: WizardStep.ReadyToRecord, label: t('wizard.steps.readyToRecord') },
  { id: WizardStep.Recording, label: t('wizard.steps.recording') },
  { id: WizardStep.Review, label: t('wizard.steps.review') },
];

export function getActiveWizardStep(
  status: CaptureStatusEvent,
  isReviewing: boolean,
): WizardStepId {
  if (isReviewing) {
    return WizardStep.Review;
  }
  if (status.isRecording) {
    return WizardStep.Recording;
  }
  if (status.zonePlaced !== false && status.trackingState !== 'notAvailable') {
    return WizardStep.ReadyToRecord;
  }
  return WizardStep.FindZone;
}

export function getWizardStepIndex(stepId: WizardStepId): number {
  return WIZARD_STEPS.findIndex((step) => step.id === stepId);
}

export function getStepHint(stepId: WizardStepId, status: CaptureStatusEvent): string {
  switch (stepId) {
    case WizardStep.FindZone:
      if (status.trackingState === 'notAvailable') {
        return t('wizard.hints.arStarting');
      }
      if (status.trackingState === 'limited') {
        switch (status.trackingReasonCode) {
          case 'initializing':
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
    case WizardStep.ReadyToRecord:
      return t('wizard.hints.readyToRecord');
    case WizardStep.Recording:
      return status.durationSec >= RECOMMENDED_DURATION_MIN_SEC
        ? t('wizard.hints.canStop')
        : t('wizard.hints.orbitZone');
    case WizardStep.Review:
      return t('wizard.hints.reviewing');
  }
}

export function getTrackingStatusLabel(
  state: CaptureStatusEvent['trackingState'],
  reasonCode?: TrackingReasonCode,
): TrackingStatus {
  switch (state) {
    case 'normal':
      return { label: t('wizard.tracking.ready'), tone: TrackingTone.Ok };
    case 'limited': {
      switch (reasonCode) {
        case 'initializing':
        case 'waiting_preview':
          return { label: t('wizard.tracking.starting'), tone: TrackingTone.Warn };
        case 'excessive_motion':
          return { label: t('wizard.tracking.slowDown'), tone: TrackingTone.Warn };
        case 'insufficient_features':
          return { label: t('wizard.tracking.needTexture'), tone: TrackingTone.Warn };
        case 'relocalizing':
          return { label: t('wizard.tracking.recovering'), tone: TrackingTone.Warn };
        default:
          return { label: t('wizard.tracking.limited'), tone: TrackingTone.Warn };
      }
    }
    default:
      if (reasonCode === 'permission_denied') {
        return { label: t('wizard.tracking.permissionDenied'), tone: TrackingTone.Error };
      }
      return { label: t('wizard.tracking.unavailable'), tone: TrackingTone.Error };
  }
}
