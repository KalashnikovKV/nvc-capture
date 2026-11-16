import type { ViewProps } from 'react-native';

import type { ThemeColor } from '@/res';

export type ThemedViewProps = ViewProps & {
  /** Theme colour of the background; the page background by default. */
  type?: ThemeColor;
};
