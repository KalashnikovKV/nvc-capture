import { CaptureStatusKind, type CaptureStatus } from '@/data';
import { t } from '@/res';

import { StatusTone, type StatusDescription } from './CaptureCard.types';

export function describeStatus(status: CaptureStatus): StatusDescription {
  switch (status.kind) {
    case CaptureStatusKind.NotSent:
      return {
        label: t('maps.status.notSent'),
        tone: StatusTone.Neutral,
        hint: t('maps.status.notSentHint'),
      };
    case CaptureStatusKind.Preparing:
      return { label: t('maps.status.preparing'), tone: StatusTone.Progress, hint: null };
    case CaptureStatusKind.Sending:
      return {
        label: t('maps.status.sending', { percent: status.progress }),
        tone: StatusTone.Progress,
        hint: null,
      };
    case CaptureStatusKind.SendFailed:
      return { label: t('maps.status.sendFailed'), tone: StatusTone.Error, hint: status.message };
    case CaptureStatusKind.Queued:
      return {
        label: t('maps.status.queued'),
        tone: StatusTone.Progress,
        hint: t('maps.status.queuedHint'),
      };
    case CaptureStatusKind.Running:
      return {
        label: t('maps.status.running'),
        tone: StatusTone.Progress,
        hint: t('maps.status.runningHint'),
      };
    case CaptureStatusKind.Success:
      return {
        label: t('maps.status.success'),
        tone: StatusTone.Ok,
        hint: t('maps.status.successHint'),
      };
    case CaptureStatusKind.Fail:
      return { label: t('maps.status.fail'), tone: StatusTone.Error, hint: status.reason };
    case CaptureStatusKind.Gone:
      return {
        label: t('maps.status.gone'),
        tone: StatusTone.Neutral,
        hint: t('maps.status.goneHint'),
      };
    case CaptureStatusKind.Unknown:
      return {
        label: t('maps.status.unknown'),
        tone: StatusTone.Neutral,
        hint: t('maps.status.unknownHint'),
      };
  }
}

/** A map that is ready or on its way stays on the service after the phone forgets the capture. */
export function isOnService(status: CaptureStatus): boolean {
  return (
    status.kind === CaptureStatusKind.Success ||
    status.kind === CaptureStatusKind.Queued ||
    status.kind === CaptureStatusKind.Running
  );
}

/**
 * The job the phone may delete from the service: one queued, ready or failed. A map being built
 * is not offered (the service refuses it until the build ends), nor one the service does not have.
 */
export function deletableJobId(status: CaptureStatus): string | null {
  switch (status.kind) {
    case CaptureStatusKind.Queued:
    case CaptureStatusKind.Success:
    case CaptureStatusKind.Fail:
      return status.jobId;
    default:
      return null;
  }
}

export function isSending(status: CaptureStatus): boolean {
  return status.kind === CaptureStatusKind.Preparing || status.kind === CaptureStatusKind.Sending;
}
