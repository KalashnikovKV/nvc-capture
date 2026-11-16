import { StyleSheet } from 'react-native';

import { Spacing, WizardColors } from '@/res';

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  grabber: {
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  grabberBar: {
    width: 36,
    height: 5,
    borderRadius: 3,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  metrics: {
    gap: 10,
    marginTop: Spacing.two,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  metricLabel: {
    fontSize: 15,
    flex: 1,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  errorBox: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: Spacing.two,
  },
  errorText: {
    fontSize: 16,
    lineHeight: 22,
  },
  howTo: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  howToTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  picture: {
    alignSelf: 'center',
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.one,
  },
  orbit: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: WizardColors.accent,
  },
  spot: {
    width: 52,
    height: 52,
    borderWidth: 2,
    borderRadius: 4,
  },
  walker: {
    position: 'absolute',
    top: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: WizardColors.recordIdle,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  arrow: {
    position: 'absolute',
    right: 4,
    bottom: 6,
    fontSize: 24,
    fontWeight: '700',
    color: WizardColors.accent,
  },
  howToRow: {
    flexDirection: 'row',
    gap: 10,
  },
  howToNumber: {
    width: 18,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
  },
  howToText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  spacer: {
    flexGrow: 1,
    minHeight: Spacing.three,
  },
  actions: {
    gap: 10,
  },
});
