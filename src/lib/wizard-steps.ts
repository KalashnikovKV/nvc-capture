import type { CaptureStatusEvent } from 'expo-nvc-capture';

import {
  getPathLimitStatus,
  getSpanLimitStatus,
  getYawLimitStatus,
  MAP_ZONE_LABEL,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
  RECOMMENDED_DURATION_MAX_SEC,
  RECOMMENDED_DURATION_MIN_SEC,
} from '@/lib/capture-zone';

export type WizardStepId = 'find-zone' | 'ready-to-record' | 'recording' | 'review';

export interface WizardStepDefinition {
  id: WizardStepId;
  label: string;
}

export const WIZARD_STEPS: WizardStepDefinition[] = [
  { id: 'find-zone', label: 'Зона' },
  { id: 'ready-to-record', label: 'Запись' },
  { id: 'recording', label: 'Обход' },
  { id: 'review', label: 'Проверка' },
];

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  hint?: string;
}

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

export function getStepHint(stepId: WizardStepId, status: CaptureStatusEvent): string {
  switch (stepId) {
    case 'find-zone':
      if (status.trackingState === 'notAvailable') {
        return 'Подождите — AR-камера запускается…';
      }
      if (status.trackingState === 'limited') {
        if (status.trackingReason?.toLowerCase().includes('initializ')) {
          return 'AR инициализируется — медленно поводите камерой над полом';
        }
        if (status.trackingReason?.toLowerCase().includes('textured')) {
          return 'Наведите на участок с текстурой (не на гладкую стену)';
        }
        if (status.trackingReason?.toLowerCase().includes('motion')) {
          return 'Двигаете слишком быстро — замедлитесь';
        }
        return 'Медленно поводите камерой, пока AR не найдёт поверхность';
      }
      return `Наведите камеру на участок ~${MAP_ZONE_LABEL}`;
    case 'ready-to-record':
      return '';
    case 'recording':
      return 'Медленно обойдите зону по кругу, покажите все углы';
    case 'review':
      return 'Проверяем качество съёмки…';
  }
}

export function getRecordingChecklist(status: CaptureStatusEvent): ChecklistItem[] {
  const zone = status.zone;
  const durationOk =
    status.durationSec >= RECOMMENDED_DURATION_MIN_SEC &&
    status.durationSec <= RECOMMENDED_DURATION_MAX_SEC;
  const durationStarted = status.durationSec >= 5;

  if (!zone) {
    return [
      {
        id: 'duration',
        label: `Запись ${RECOMMENDED_DURATION_MIN_SEC}–${RECOMMENDED_DURATION_MAX_SEC} сек`,
        done: durationOk,
        hint: `${status.durationSec.toFixed(0)} сек`,
      },
      {
        id: 'orbit',
        label: 'Обойдите зону по кругу',
        done: false,
        hint: 'Идите медленно вокруг участка',
      },
      {
        id: 'angles',
        label: 'Покажите разные ракурсы',
        done: false,
        hint: `Нужно ≥ ${MIN_YAW_COVERAGE_DEG}°`,
      },
    ];
  }

  const pathOk = getPathLimitStatus(zone.pathLengthM) === 'ok';
  const yawOk = getYawLimitStatus(zone.yawCoverageDeg) === 'ok';
  const spanOk = getSpanLimitStatus(zone.maxHorizontalSpanM) !== 'over';

  return [
    {
      id: 'duration',
      label: `Запись ${RECOMMENDED_DURATION_MIN_SEC}–${RECOMMENDED_DURATION_MAX_SEC} сек`,
      done: durationOk,
      hint: `${status.durationSec.toFixed(0)} сек`,
    },
    {
      id: 'orbit',
      label: 'Обойдите зону по кругу',
      done: pathOk,
      hint: pathOk
        ? `${zone.pathLengthM.toFixed(1)} м — отлично`
        : `${zone.pathLengthM.toFixed(1)} / ${MIN_ORBIT_PATH_M.toFixed(1)} м — идите вокруг`,
    },
    {
      id: 'angles',
      label: 'Покажите разные ракурсы',
      done: yawOk,
      hint: yawOk
        ? `${Math.round(zone.yawCoverageDeg)}° — отлично`
        : `${Math.round(zone.yawCoverageDeg)} / ${MIN_YAW_COVERAGE_DEG}°`,
    },
    {
      id: 'zone-size',
      label: `Оставайтесь в зоне ${MAP_ZONE_LABEL}`,
      done: spanOk && durationStarted,
      hint: spanOk
        ? `${zone.maxHorizontalSpanM.toFixed(1)} м`
        : `${zone.maxHorizontalSpanM.toFixed(1)} м — слишком широко, сузьте зону`,
    },
  ];
}

export function getTrackingStatusLabel(
  state: CaptureStatusEvent['trackingState'],
  reason?: string,
): {
  label: string;
  tone: 'ok' | 'warn' | 'error';
} {
  switch (state) {
    case 'normal':
      return { label: 'AR готов', tone: 'ok' };
    case 'limited': {
      const normalized = reason?.toLowerCase() ?? '';
      if (normalized.includes('initializ') || normalized.includes('starting')) {
        return { label: 'AR запускается', tone: 'warn' };
      }
      if (normalized.includes('motion')) {
        return { label: 'Замедлитесь', tone: 'warn' };
      }
      if (normalized.includes('textured') || normalized.includes('features')) {
        return { label: 'Нужна текстура', tone: 'warn' };
      }
      if (normalized.includes('relocaliz')) {
        return { label: 'AR восстанавливается', tone: 'warn' };
      }
      return { label: 'AR ограничен', tone: 'warn' };
    }
    default:
      return { label: 'AR недоступен', tone: 'error' };
  }
}
