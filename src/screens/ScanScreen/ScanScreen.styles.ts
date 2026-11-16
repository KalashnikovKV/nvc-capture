import { StyleSheet } from 'react-native';

import { Spacing } from '@/res';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    ...StyleSheet.absoluteFill,
  },
  controlsHost: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
  },
});
