import type { SymbolViewProps } from 'expo-symbols';

import { ScreenName } from '@/navigation/types';

import type { TabPalette } from './TabBar.types';

/** Over the camera: light text on a dark glass bar. */
export const SCAN_PALETTE: TabPalette = {
  bar: 'rgba(0,0,0,0.55)',
  activeBackground: 'rgba(255,255,255,0.16)',
  activeText: '#FFFFFF',
  inactiveText: 'rgba(255,255,255,0.72)',
};

export const LIGHT_PALETTE: TabPalette = {
  bar: '#F3F4F6',
  activeBackground: '#FFFFFF',
  activeText: '#0F766E',
  inactiveText: '#4B5563',
};

export const DARK_PALETTE: TabPalette = {
  bar: '#1C1C1E',
  activeBackground: '#2E3135',
  activeText: '#5EEAD4',
  inactiveText: '#B0B4BA',
};

/** SF Symbols on iOS, Material Symbols on Android. */
export const TAB_ICONS: Record<string, SymbolViewProps['name']> = {
  [ScreenName.Scan]: { ios: 'camera.viewfinder', android: 'center_focus_strong' },
  [ScreenName.Maps]: { ios: 'map', android: 'map' },
  [ScreenName.Settings]: { ios: 'gearshape', android: 'settings' },
};
