import { StyleSheet } from 'react-native';

import { Spacing } from '@/res';

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: 20,
    paddingTop: Spacing.three,
  },
  title: {
    flex: 1,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  lead: {
    fontSize: 16,
    lineHeight: 23,
  },
  center: {
    textAlign: 'center',
  },
  cameraBox: {
    height: 300,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraMissing: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(127,127,127,0.4)',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  frame: {
    width: 190,
    height: 190,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  cameraCaption: {
    position: 'absolute',
    bottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  cameraCaptionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  codeBlock: {
    gap: Spacing.two,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 3,
    fontVariant: ['tabular-nums'],
  },
  confirm: {
    gap: Spacing.three,
  },
  requestCard: {
    borderRadius: 14,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  browser: {
    fontSize: 20,
    fontWeight: '700',
  },
  asked: {
    fontSize: 15,
  },
  warning: {
    fontSize: 15,
    lineHeight: 22,
  },
  error: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
});
