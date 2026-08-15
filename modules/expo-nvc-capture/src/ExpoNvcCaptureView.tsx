import { requireNativeViewManager } from 'expo-modules-core';

import type { ExpoNvcCaptureViewProps } from './ExpoNvcCapture.types';

const NativeView = requireNativeViewManager<ExpoNvcCaptureViewProps>(
  'ExpoNvcCapture',
  'ExpoNvcCaptureView',
);

export default NativeView;
