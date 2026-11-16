import { Colors } from '@/res';

import { useColorScheme } from './useColorScheme';

/** The light or dark palette for the current system appearance. */
export function useTheme() {
  const scheme = useColorScheme();
  const theme = scheme === 'unspecified' ? 'light' : scheme;

  return Colors[theme];
}
