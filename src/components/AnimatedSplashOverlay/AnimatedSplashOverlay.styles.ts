import { StyleSheet } from 'react-native';

// The same colour and image size as the expo-splash-screen plugin in app.json, so the native
// splash hands over to this overlay without a jump.
export const styles = StyleSheet.create({
  image: {
    width: 160,
    aspectRatio: 600 / 399,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
});
