import { SymbolView } from 'expo-symbols';
import { useContext } from 'react';
import { Pressable, Text, View } from 'react-native';

import { TabPaletteContext } from './TabBar.context';
import { styles } from './TabBar.styles';
import type { TabButtonProps } from './TabBar.types';

export function TabButton({ label, icon, isFocused, onPress, onLongPress }: TabButtonProps) {
  const palette = useContext(TabPaletteContext);
  const color = isFocused ? palette.activeText : palette.inactiveText;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.hit}>
      <View style={[styles.tab, isFocused ? { backgroundColor: palette.activeBackground } : null]}>
        <SymbolView name={icon} size={20} tintColor={color} style={styles.icon} />
        <Text style={[styles.label, { color }, isFocused ? styles.labelActive : null]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
