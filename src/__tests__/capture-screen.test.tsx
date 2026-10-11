import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import CaptureScreen from '@/app/index';

jest.mock('@/components/capture-tab-bar', () => ({
  CAPTURE_TAB_BAR_BODY: 64,
}));

jest.mock('expo-nvc-capture', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    ExpoNvcCaptureView: () => React.createElement(View, { testID: 'ar-camera' }),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      React.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
  };
});

const mockScreenState = {
  status: {
    isRecording: false,
    durationSec: 0,
    poseCount: 0,
    trackingState: 'normal' as const,
  },
  isSupported: true,
  cameraGranted: true,
  error: null as string | null,
  isSaving: false,
  resultVisible: false,
  lastCapture: null,
  lastPreflight: null,
  onboardingVisible: false,
  activeStep: 'ready-to-record' as const,
  hint: 'Нажмите «Запись» и медленно обойдите зону.',
  trackingStatus: { label: 'AR готов', tone: 'ok' as const },
  isExpoGo: false,
  recordDisabled: false,
  recordLabel: 'Запись',
  handleRecordPress: jest.fn(),
  dismissResult: jest.fn(),
  handleSendBundle: jest.fn(),
  handleOpenBrowser: jest.fn(),
  handleRequestCameraPermission: jest.fn(),
  setOnboardingVisible: jest.fn(),
};

jest.mock('@/hooks/use-capture-screen', () => ({
  useCaptureScreen: () => mockScreenState,
}));

afterEach(async () => {
  await cleanup();
  mockScreenState.isSupported = true;
  mockScreenState.cameraGranted = true;
  mockScreenState.isExpoGo = false;
  mockScreenState.hint = 'Нажмите «Запись» и медленно обойдите зону.';
  jest.clearAllMocks();
});

describe('CaptureScreen', () => {
  it('puts the scan title, the hint, and the record button over the camera', async () => {
    await render(<CaptureScreen />);

    expect(screen.getByTestId('ar-camera')).toBeTruthy();
    expect(screen.getByText('Сканирование')).toBeTruthy();
    expect(screen.getByText('AR готов')).toBeTruthy();
    expect(screen.getByText('Нажмите «Запись» и медленно обойдите зону.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Начать или остановить запись AR-съёмки'));
    expect(mockScreenState.handleRecordPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Нужен доступ к камере')).toBeNull();
  });

  it('asks for the camera when access is missing', async () => {
    mockScreenState.cameraGranted = false;

    await render(<CaptureScreen />);

    expect(screen.queryByTestId('ar-camera')).toBeNull();
    expect(screen.getByText('Нужен доступ к камере')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Разрешить камеру'));
    expect(mockScreenState.handleRequestCameraPermission).toHaveBeenCalledTimes(1);
  });

  it('explains that AR needs a development build when the module is missing', async () => {
    mockScreenState.isSupported = false;

    await render(<CaptureScreen />);

    expect(screen.getByText('AR недоступен')).toBeTruthy();
    expect(screen.queryByText('Нужен доступ к камере')).toBeNull();
  });
});
