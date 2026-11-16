import { Text } from 'react-native';

import { useTheme } from '@/data/hooks';

import { styles } from './ThemedText.styles';
import { TextVariant, type ThemedTextProps } from './ThemedText.types';

export function ThemedText({
  style,
  type = TextVariant.Default,
  themeColor = 'text',
  ...textProps
}: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor] }, styles[type], style]} {...textProps} />;
}
