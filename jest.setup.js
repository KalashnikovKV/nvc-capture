import '@testing-library/jest-native/extend-expect';

// Animation libraries ship their own mocks for tests without a native runtime.
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

// The AR module is native: without a device it cannot load. Any test may replace this default
// with its own jest.mock('expo-nvc-capture', ...).
jest.mock('expo-nvc-capture', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    ExpoNvcCaptureView: () => React.createElement(View, { testID: 'ar-camera' }),
    ExpoNvcCaptureModule: {
      isSupported: () => false,
      getCameraPermissionStatus: () => 'granted',
      requestCameraPermission: async () => 'granted',
      resumeSessionIfNeeded: () => undefined,
      getStatus: () => ({
        isRecording: false,
        durationSec: 0,
        poseCount: 0,
        trackingState: 'notAvailable',
        trackingReason: '',
        trackingReasonCode: '',
      }),
      addListener: () => ({ remove: () => undefined }),
      startRecording: async () => undefined,
      stopRecording: async () => null,
      writeCaptureZip: async () => undefined,
    },
  };
});
