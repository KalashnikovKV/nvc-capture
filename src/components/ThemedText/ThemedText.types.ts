import type { TextProps } from 'react-native';

import type { ThemeColor } from '@/res';

export const TextVariant = {
  Default: 'default',
  /** Screen header: My maps, Settings. */
  Title: 'title',
  /** Section or notice header. */
  Subtitle: 'subtitle',
  Small: 'small',
  SmallBold: 'smallBold',
} as const;

export type TextVariant = (typeof TextVariant)[keyof typeof TextVariant];

export type ThemedTextProps = TextProps & {
  type?: TextVariant;
  themeColor?: ThemeColor;
};
