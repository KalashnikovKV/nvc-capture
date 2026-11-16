/** The four steps of a scan, as the progress row above the camera shows them. */
export const WizardStep = {
  FindZone: 'find-zone',
  ReadyToRecord: 'ready-to-record',
  Recording: 'recording',
  Review: 'review',
} as const;

export type WizardStepId = (typeof WizardStep)[keyof typeof WizardStep];

export interface WizardStepDefinition {
  id: WizardStepId;
  label: string;
}

/** Colour of the AR status pill. */
export const TrackingTone = {
  Ok: 'ok',
  Warn: 'warn',
  Error: 'error',
} as const;

export type TrackingTone = (typeof TrackingTone)[keyof typeof TrackingTone];

export interface TrackingStatus {
  label: string;
  tone: TrackingTone;
}
