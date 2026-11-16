import { StyleSheet } from 'react-native';

import { WizardColors } from '@/res';

export const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stepRow: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  stepTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'center',
  },
  connector: {
    flex: 1,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    maxWidth: 20,
  },
  connectorRight: {
    marginLeft: -1,
  },
  connectorDone: {
    backgroundColor: WizardColors.accent,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  dotActive: {
    backgroundColor: WizardColors.accent,
    borderColor: WizardColors.accent,
  },
  dotDone: {
    backgroundColor: WizardColors.accent,
    borderColor: WizardColors.accent,
  },
  dotNumber: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '700',
  },
  dotNumberActive: {
    color: '#00332C',
  },
  checkmark: {
    color: '#00332C',
    fontSize: 14,
    fontWeight: '800',
  },
  label: {
    color: WizardColors.textMutedOnDark,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  labelActive: {
    color: WizardColors.textOnDark,
  },
});
