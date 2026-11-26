import { StyleSheet } from 'react-native';

import { Spacing, WizardColors } from '@/res';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D1117',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    gap: Spacing.three,
  },
  title: {
    color: WizardColors.textOnDark,
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
  },
  lead: {
    color: WizardColors.textMutedOnDark,
    fontSize: 17,
    lineHeight: 24,
  },
  point: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  bullet: {
    color: WizardColors.accent,
    fontSize: 17,
    lineHeight: 24,
  },
  pointText: {
    flex: 1,
    color: WizardColors.textOnDark,
    fontSize: 17,
    lineHeight: 24,
  },
  agreeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 48,
    marginTop: Spacing.two,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: WizardColors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: WizardColors.accent,
  },
  tick: {
    color: '#042F2E',
    fontSize: 17,
    fontWeight: '800',
  },
  agreeText: {
    flex: 1,
    color: WizardColors.textOnDark,
    fontSize: 17,
    fontWeight: '600',
  },
  more: {
    color: WizardColors.textMutedOnDark,
    fontSize: 14,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
  },
});
