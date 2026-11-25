import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { TabBar } from '@/components';
import { t } from '@/res';
import { MapsScreen, ScanScreen, SettingsScreen } from '@/screens';

import { ScreenName, type TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

/** Scan · My maps · Settings; the tab bar floats over the screens and hides while recording. */
export function Tabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tab.Screen
        name={ScreenName.Scan}
        component={ScanScreen}
        options={{ title: t('tabs.scan') }}
      />
      <Tab.Screen
        name={ScreenName.Maps}
        component={MapsScreen}
        options={{ title: t('tabs.maps') }}
      />
      <Tab.Screen
        name={ScreenName.Settings}
        component={SettingsScreen}
        options={{ title: t('tabs.settings') }}
      />
    </Tab.Navigator>
  );
}
