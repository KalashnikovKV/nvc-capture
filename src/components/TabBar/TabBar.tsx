import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabBarHidden } from '@/data';
import { useColorScheme } from '@/data/hooks';
import { ScreenName } from '@/navigation/types';

import { DARK_PALETTE, LIGHT_PALETTE, SCAN_PALETTE, TAB_ICONS } from './TabBar.constants';
import { TabPaletteContext } from './TabBar.context';
import { styles } from './TabBar.styles';
import { TabButton } from './TabButton';

/** The floating tab pill: dark over the camera, themed elsewhere, hidden while recording. */
export function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const isHidden = useTabBarHidden();

  if (isHidden) {
    return null;
  }

  const isOnScan = state.routes[state.index]?.name === ScreenName.Scan;
  const palette = isOnScan ? SCAN_PALETTE : scheme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;

  return (
    <View style={[styles.list, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <TabPaletteContext.Provider value={palette}>
        <View style={[styles.pill, { backgroundColor: palette.bar }]}>
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            };
            const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
            return (
              <TabButton
                key={route.key}
                label={descriptors[route.key].options.title ?? route.name}
                icon={TAB_ICONS[route.name]}
                isFocused={isFocused}
                onPress={onPress}
                onLongPress={onLongPress}
              />
            );
          })}
        </View>
      </TabPaletteContext.Provider>
    </View>
  );
}
