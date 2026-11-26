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
        options={{ headerShown: true, title: t('privacy.title') }}
      />
    </RootStack.Navigator>
  );
}
