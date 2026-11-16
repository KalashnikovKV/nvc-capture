import { View } from 'react-native';

import { useTheme } from '@/data/hooks';

import type { ThemedViewProps } from './ThemedView.types';

export function ThemedView({ style, type = 'background', ...viewProps }: ThemedViewProps) {
  const theme = useTheme();

  return <View style={[{ backgroundColor: theme[type] }, style]} {...viewProps} />;
}
