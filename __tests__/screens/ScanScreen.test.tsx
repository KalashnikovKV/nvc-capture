import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { ScanScreen } from '@/screens';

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
  termsVisible: false,
  handleTermsAccepted: jest.fn(),
  activeStep: 'ready-to-record' as const,
  hint: 'Tap Record, then walk slowly around the spot',
  trackingStatus: { label: 'AR ready', tone: 'ok' as const },
  tabsHidden: false,
  isExpoGo: false,
  recordDisabled: false,
  recordLabel: 'Record',
  handleRecordPress: jest.fn(),
  handleCancelRecording: jest.fn(),
  dismissResult: jest.fn(),
  handleBuildMap: jest.fn(),
  openCameraSettings: jest.fn(),
  handleOnboardingComplete: jest.fn(),
};

jest.mock('@/data/hooks/useScanScreen', () => ({
  useScanScreen: () => mockScreenState,
}));

afterEach(async () => {
  await cleanup();
  mockScreenState.status = {
    isRecording: false,
    durationSec: 0,
    poseCount: 0,
    trackingState: 'normal' as const,
  };
  mockScreenState.isSupported = true;
  mockScreenState.cameraGranted = true;
  mockScreenState.isExpoGo = false;
  mockScreenState.hint = 'Tap Record, then walk slowly around the spot';
  jest.clearAllMocks();
});

describe('ScanScreen', () => {
  it('puts the scan title, the hint, and the record button over the camera', async () => {
    await render(<ScanScreen />);

    expect(screen.getByTestId('ar-camera')).toBeTruthy();
    expect(screen.getByText('Scan')).toBeTruthy();
    expect(screen.getByText('AR ready')).toBeTruthy();
    expect(screen.getByText('Tap Record, then walk slowly around the spot')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Start or stop recording'));
    expect(mockScreenState.handleRecordPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Camera access needed')).toBeNull();
  });

  it('shows Cancel and the progress line instead of the title while recording', async () => {
    mockScreenState.status = { ...mockScreenState.status, isRecording: true, durationSec: 12 };

    await render(<ScanScreen />);

    expect(screen.queryByText('Scan')).toBeNull();
    expect(screen.getByText('12 / 30 s')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Cancel the recording and discard this take'));
    expect(mockScreenState.handleCancelRecording).toHaveBeenCalledTimes(1);
  });

  it('sends the user to Settings when camera access was refused', async () => {
    mockScreenState.cameraGranted = false;

    await render(<ScanScreen />);

    expect(screen.queryByTestId('ar-camera')).toBeNull();
    expect(screen.getByText('Camera access needed')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open Settings'));
    expect(mockScreenState.openCameraSettings).toHaveBeenCalledTimes(1);
  });

  it('explains that AR needs a development build when the module is missing', async () => {
    mockScreenState.isSupported = false;

    await render(<ScanScreen />);

    expect(screen.getByText('AR is not available')).toBeTruthy();
    expect(screen.queryByText('Camera access needed')).toBeNull();
  });
});
