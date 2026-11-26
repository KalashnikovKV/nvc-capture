import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

/** Every screen of the app by name; navigators, screens and tests use these, never strings. */
export const ScreenName = {
  Tabs: 'tabs',
  Scan: 'scan_screen',
  Maps: 'maps_screen',
  Settings: 'settings_screen',
  Connect: 'connect_screen',
  Privacy: 'privacy_screen',
} as const;

export type ScreenName = (typeof ScreenName)[keyof typeof ScreenName];

export type TabParamList = {
  [ScreenName.Scan]: undefined;
  [ScreenName.Maps]: undefined;
  [ScreenName.Settings]: undefined;
};

export type StackParamList = {
  [ScreenName.Tabs]: NavigatorScreenParams<TabParamList>;
  [ScreenName.Connect]: undefined;
  [ScreenName.Privacy]: undefined;
};

/** Navigation from a screen: switch tabs, open Use on a computer, go back. */
export type AppNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList>,
  NativeStackNavigationProp<StackParamList>
>;
