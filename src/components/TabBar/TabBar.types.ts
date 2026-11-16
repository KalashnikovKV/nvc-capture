import type { SymbolViewProps } from 'expo-symbols';

export interface TabPalette {
  bar: string;
  activeBackground: string;
  activeText: string;
  inactiveText: string;
}

export interface TabButtonProps {
  label: string;
  icon: SymbolViewProps['name'];
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}
