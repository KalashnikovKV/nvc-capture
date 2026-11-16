import { StyleSheet } from 'react-native';

import { Spacing, WizardColors } from '@/res';

export const styles = StyleSheet.create({
  footer: {
    gap: Spacing.two,
    alignItems: 'center',
    paddingBottom: Spacing.one,
  },
  errorText: {
    color: WizardColors.error,
    textAlign: 'center',
    fontSize: 14,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  recordButton: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: WizardColors.recordIdle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  recordButtonActive: {
    backgroundColor: '#7F1D1D',
  },
  recordButtonDisabled: {
    opacity: 0.55,
  },
  recordButtonPressed: {
    transform: [{ scale: 0.96 }],
  },
  recordButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
});
