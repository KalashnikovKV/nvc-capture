import { t } from '@/res';
import { ConnectScreen, PrivacyScreen } from '@/screens';

import { RootStack } from './RootStack';
import { Tabs } from './Tabs';
import { ScreenName } from './types';

/** The tabs; Use on a computer over them as a modal that closes with a swipe or Close; Privacy. */
export function MainFlow() {
  return (
    <RootStack.Navigator screenOptions={{ headerShown: false, orientation: 'portrait' }}>
      <RootStack.Screen name={ScreenName.Tabs} component={Tabs} />
      <RootStack.Screen
        name={ScreenName.Connect}
        component={ConnectScreen}
        options={{ presentation: 'modal' }}
      />
      <RootStack.Screen
        name={ScreenName.Privacy}
        component={PrivacyScreen}
        // Back is the bare ‹ arrow, as in system apps; the screen before is the tabs, whose name
        // would otherwise become the back button's label.
        options={{
          headerShown: true,
          title: t('privacy.title'),
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
    </RootStack.Navigator>
  );
}
