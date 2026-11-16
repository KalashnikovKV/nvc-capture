import type { Colors } from './colors';

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
