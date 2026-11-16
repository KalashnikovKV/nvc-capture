import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay, ErrorBoundary } from '@/components';
import { useColorScheme } from '@/data/hooks';
import { MainFlow } from '@/navigation';

void SplashScreen.preventAutoHideAsync();

export default function App() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ErrorBoundary>
        <NavigationContainer theme={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <MainFlow />
        </NavigationContainer>
        <AnimatedSplashOverlay />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
