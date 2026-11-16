import { StyleSheet } from 'react-native';

import { Spacing, WizardColors } from '@/res';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
    backgroundColor: '#0D1117',
  },
  title: {
    color: WizardColors.textOnDark,
    textAlign: 'center',
  },
  hint: {
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 22,
  },
});
