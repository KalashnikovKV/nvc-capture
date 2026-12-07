import { StyleSheet } from 'react-native';

import { Spacing, WizardColors } from '@/res';

const textShadow = {
  textShadowColor: 'rgba(0,0,0,0.65)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
} as const;

export const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: 20,
    paddingTop: Spacing.two,
  },
  topPanel: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  appTitle: {
    color: WizardColors.textOnDark,
    ...textShadow,
  },
  trackingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(127, 29, 29, 0.85)',
  },
  trackingOk: {
    backgroundColor: 'rgba(6, 78, 59, 0.85)',
  },
  trackingWarn: {
    backgroundColor: 'rgba(120, 53, 15, 0.85)',
  },
  trackingError: {
    backgroundColor: 'rgba(127, 29, 29, 0.85)',
  },
  trackingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FECACA',
  },
  trackingDotOk: {
    backgroundColor: '#A7F3D0',
  },
  trackingDotWarn: {
    backgroundColor: '#FFEDD5',
  },
  trackingDotError: {
    backgroundColor: '#FECACA',
  },
  trackingText: {
    color: '#FECACA',
    fontSize: 13,
    fontWeight: '700',
  },
  trackingTextOk: {
    color: '#A7F3D0',
  },
  trackingTextWarn: {
    color: '#FFEDD5',
  },
  trackingTextError: {
    color: '#FECACA',
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  cancelDisabled: {
    opacity: 0.5,
  },
  cancelPressed: {
    opacity: 0.8,
  },
  cancelText: {
    color: WizardColors.textOnDark,
    fontSize: 16,
    fontWeight: '700',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: WizardColors.recordIdle,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: WizardColors.warning,
  },
  progressFillEnough: {
    backgroundColor: WizardColors.accent,
  },
  progressTick: {
    position: 'absolute',
    top: 0,
    width: 2,
    height: 6,
    marginLeft: -1,
    backgroundColor: '#FFFFFF',
  },
  progressText: {
    color: WizardColors.textOnDark,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 64,
    textAlign: 'right',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    color: WizardColors.textMutedOnDark,
    fontSize: 13,
  },
  stepHint: {
    color: WizardColors.textOnDark,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
    ...textShadow,
  },
  expoGoHint: {
    color: '#FFCC80',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    ...textShadow,
  },
});
