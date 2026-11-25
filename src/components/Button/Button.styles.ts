import { StyleSheet } from 'react-native';

import { Spacing, WizardColors } from '@/res';

export const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  spinner: {
    marginRight: Spacing.two,
  },
  regular: {
    minHeight: 48,
    borderRadius: 12,
  },
  compact: {
    minHeight: 44,
    borderRadius: 8,
  },
  primary: {
    backgroundColor: WizardColors.accent,
  },
  secondary: {
    borderWidth: 1,
  },
  text: {
    paddingHorizontal: Spacing.two,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    fontWeight: '700',
    textAlign: 'center',
  },
  labelRegular: {
    fontSize: 17,
  },
  labelCompact: {
    fontSize: 15,
  },
  labelPrimary: {
    color: '#042F2E',
  },
});
