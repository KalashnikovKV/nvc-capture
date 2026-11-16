import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { StackParamList } from './types';

export const RootStack = createNativeStackNavigator<StackParamList>();
