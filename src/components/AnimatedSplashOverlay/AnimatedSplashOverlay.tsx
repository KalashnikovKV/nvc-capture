import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { styles } from './AnimatedSplashOverlay.styles';

const FADE_DURATION_MS = 600;

const fadeOut = new Keyframe({
  0: { transform: [{ scale: 1 }], opacity: 1 },
  20: { opacity: 1 },
  70: { opacity: 0, easing: Easing.elastic(0.7) },
  100: { opacity: 0, transform: [{ scale: 1 }], easing: Easing.elastic(0.7) },
});

/** Holds the native splash image until the first layout, then fades it out. */
export function AnimatedSplashOverlay() {
  const [isFading, setIsFading] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) {
    return null;
  }

  const image = <Image style={styles.image} source={require('@/assets/images/splash-icon.png')} />;

  return isFading ? (
    <Animated.View
      entering={fadeOut.duration(FADE_DURATION_MS).withCallback((finished) => {
        'worklet';
        if (finished) {
          scheduleOnRN(setIsVisible, false);
        }
      })}
      style={styles.overlay}>
      {image}
    </Animated.View>
  ) : (
    <View
      onLayout={() => {
        void SplashScreen.hideAsync().finally(() => setIsFading(true));
      }}
      style={styles.overlay}>
      {image}
    </View>
  );
}
