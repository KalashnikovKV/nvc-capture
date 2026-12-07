/** Light and dark colours of the screens outside the camera. */
export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    textSecondary: '#60646C',
    danger: '#B91C1C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    textSecondary: '#B0B4BA',
    danger: '#FCA5A5',
  },
} as const;

/**
 * The dots over what the depth sensor has measured during a take, in the colours the native
 * module draws them (ZoneCoverage.swift): bright, so they stand out on dark fabric and on a
 * light floor alike.
 */
export const CoverageColors = {
  little: '#FF2D55',
  more: '#FFD60A',
  enough: '#30D158',
} as const;

/** The scan flow palette: accent, record red, and text over the camera. */
export const WizardColors = {
  accent: '#00BFA5',
  accentMuted: 'rgba(0, 191, 165, 0.25)',
  warning: '#FF9800',
  error: '#EF5350',
  textOnDark: '#FFFFFF',
  textMutedOnDark: 'rgba(255, 255, 255, 0.72)',
  recordIdle: '#EF5350',
} as const;
