import { StyleSheet } from 'react-native';

import { Spacing } from '@/res';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.three,
  },
  section: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: Spacing.two,
  },
  group: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  copy: {
    flex: 1,
    gap: Spacing.one,
  },
  rowPressed: {
    opacity: 0.7,
  },
  version: {
    textAlign: 'center',
    marginTop: Spacing.two,
  },
  chevron: {
    fontSize: 24,
    fontWeight: '300',
  },
  loading: {
    padding: Spacing.three,
  },
});
