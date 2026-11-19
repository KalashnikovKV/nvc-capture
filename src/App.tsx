import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay, ErrorBoundary } from '@/components';
import { clearUploadLeftovers } from '@/data';
import { useColorScheme } from '@/data/hooks';
import { MainFlow } from '@/navigation';

void SplashScreen.preventAutoHideAsync();
// Nothing is sending yet: zips of uploads cut short by closing the app can go.
void clearUploadLeftovers();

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
