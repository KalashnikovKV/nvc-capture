import { ConnectScreen } from '@/screens';

import { RootStack } from './RootStack';
import { Tabs } from './Tabs';
import { ScreenName } from './types';

/** The tabs, and Use on a computer over them as a modal that closes with a swipe or Close. */
export function MainFlow() {
  return (
    <RootStack.Navigator screenOptions={{ headerShown: false, orientation: 'portrait' }}>
      <RootStack.Screen name={ScreenName.Tabs} component={Tabs} />
      <RootStack.Screen
        name={ScreenName.Connect}
        component={ConnectScreen}
        options={{ presentation: 'modal' }}
      />
    </RootStack.Navigator>
  );
}
