import { StatusTone } from './CaptureCard.types';

/** Badge [background, text] per tone; every pair passes WCAG AA contrast. */
export const TONE_COLORS: Record<StatusTone, { light: [string, string]; dark: [string, string] }> =
  {
    [StatusTone.Neutral]: { light: ['#F3F4F6', '#374151'], dark: ['#2E3135', '#E5E7EB'] },
    [StatusTone.Progress]: { light: ['#FEF3C7', '#92400E'], dark: ['#3B2F12', '#FCD34D'] },
    [StatusTone.Ok]: { light: ['#ECFDF5', '#065F46'], dark: ['#0B3B2E', '#A7F3D0'] },
    [StatusTone.Error]: { light: ['#FEF2F2', '#991B1B'], dark: ['#3F1416', '#FECACA'] },
  };
