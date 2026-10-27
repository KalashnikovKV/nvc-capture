import { usePathname } from 'expo-router';
import { TabList, TabSlot, Tabs, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';

/** Height of the pill itself, without the home-indicator inset. */
export const CAPTURE_TAB_BAR_BODY = 64;

interface TabPalette {
  bar: string;
  activeBackground: string;
  activeText: string;
  inactiveText: string;
}

const SCAN_PALETTE: TabPalette = {
  bar: 'rgba(255,255,255,0.08)',
  activeBackground: 'rgba(255,255,255,0.14)',
  activeText: '#FFFFFF',
  inactiveText: 'rgba(255,255,255,0.65)',
};

const LIGHT_PALETTE: TabPalette = {
  bar: '#F3F4F6',
  activeBackground: '#FFFFFF',
  activeText: '#0F766E',
  inactiveText: '#6B7280',
};

const DARK_PALETTE: TabPalette = {
  bar: '#1C1C1E',
  activeBackground: '#2E3135',
  activeText: '#5EEAD4',
  inactiveText: '#B0B4BA',
};

const TabPaletteContext = createContext<TabPalette>(SCAN_PALETTE);

export default function CaptureTabBar() {
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <CaptureTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>{t('tabs.scan')}</TabButton>
          </TabTrigger>
          <TabTrigger name="captures" href="/captures" asChild>
            <TabButton>{t('tabs.captures')}</TabButton>
          </TabTrigger>
          <TabTrigger name="settings" href="/settings" asChild>
            <TabButton>{t('tabs.settings')}</TabButton>
          </TabTrigger>
        </CaptureTabList>
      </TabList>
    </Tabs>
  );
}

function CaptureTabList({ children, style, ...props }: ViewProps) {
  const pathname = usePathname();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const onScan = pathname === '/' || pathname === '/index' || pathname === '';
  const palette = onScan ? SCAN_PALETTE : scheme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;

  return (
    <View
      {...props}
      style={[style, styles.list, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <TabPaletteContext.Provider value={palette}>
        <View style={[styles.pill, { backgroundColor: palette.bar }]}>{children}</View>
      </TabPaletteContext.Provider>
    </View>
  );
}

function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  const palette = useContext(TabPaletteContext);

  return (
    <Pressable {...props} style={styles.hit}>
      <View
        style={[
          styles.tab,
          isFocused ? { backgroundColor: palette.activeBackground } : null,
        ]}>
        <Text
          style={[
            styles.label,
            { color: isFocused ? palette.activeText : palette.inactiveText },
            isFocused ? styles.labelOn : null,
          ]}>
          {children}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
  },
  slot: {
    flex: 1,
  },
  list: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    paddingTop: 8,
    flexDirection: 'column',
  },
  pill: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 8,
    padding: 6,
    borderRadius: 22,
  },
  hit: {
    flex: 1,
  },
  tab: {
    minHeight: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  labelOn: {
    fontWeight: '700',
  },
});
