import * as Haptics from 'expo-haptics';

/**
 * What the hand feels while the eyes are on the camera: a tap when a take starts or stops, and
 * success or a warning when a check or a send ends. Silent where the device has no haptics.
 */
const quietly = (feel: Promise<void>) => void feel.catch(() => undefined);

export const haptics = {
  press: () => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
