import { StyleSheet } from 'react-native';

import { Spacing } from '@/res';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  hint: {
    textAlign: 'center',
    opacity: 0.8,
  },
});
