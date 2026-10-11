import { cleanup, render, screen } from '@testing-library/react-native';

import CapturesScreen from '@/app/captures';
import type { SavedCapture } from '@/lib/captures';

jest.mock('@/components/capture-tab-bar', () => ({
  CAPTURE_TAB_BAR_BODY: 64,
}));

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
  captures: [] as SavedCapture[],
  isRefreshing: false,
  loadCaptures: jest.fn(),
  handleSend: jest.fn(),
  handleOpenBrowser: jest.fn(),
  handleDelete: jest.fn(),
};

jest.mock('@/hooks/use-captures-screen', () => ({
  useCapturesScreen: () => mockScreenState,
}));

function makeCapture(): SavedCapture {
  return {
    captureId: 'capture_2026-10-06_145900',
    directory: '/documents/captures/capture_2026-10-06_145900',
    videoPath: '/documents/captures/capture_2026-10-06_145900/video.mp4',
    posesPath: '/documents/captures/capture_2026-10-06_145900/poses.json',
    metadataPath: '/documents/captures/capture_2026-10-06_145900/metadata.json',
    durationSec: 22,
    poseCount: 186,
    depthFrameCount: 186,
    floorDetected: true,
    preflightOk: true,
    savedAt: '2026-10-06T11:59:00.000Z',
  };
}

afterEach(async () => {
  await cleanup();
  mockScreenState.captures = [];
  mockScreenState.isRefreshing = false;
});

describe('CapturesScreen', () => {
  it('shows the empty state when there are no ready maps', async () => {
    await render(<CapturesScreen />);

    expect(screen.getByText('Пока нет карт')).toBeTruthy();
    expect(
      screen.getByText('Перейдите на вкладку «Сканировать», снимите участок и вернитесь сюда.'),
    ).toBeTruthy();
    expect(screen.queryByText('Готова')).toBeNull();
  });

  it('renders a ready map and hides the empty state', async () => {
    mockScreenState.captures = [makeCapture()];

    await render(<CapturesScreen />);

    expect(screen.getByText('Карта')).toBeTruthy();
    expect(screen.getByText('6 октября, 14:59')).toBeTruthy();
    expect(screen.queryByText('Пока нет карт')).toBeNull();
  });
});
