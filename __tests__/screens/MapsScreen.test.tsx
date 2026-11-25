import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import type { CaptureStatus, SavedCapture } from '@/data';
import { MapsScreen } from '@/screens';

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
  statuses: {} as Record<string, CaptureStatus>,
  syncedAt: null as string | null,
  syncError: null as string | null,
  now: Date.parse('2026-11-15T12:00:00Z'),
  isRefreshing: false,
  workingCaptureIds: new Set<string>() as ReadonlySet<string>,
  refresh: jest.fn(async () => undefined),
  openConnect: jest.fn(),
  handleBuild: jest.fn(),
  handleCancelSending: jest.fn(),
  handleShare: jest.fn(),
  handleDelete: jest.fn(),
  handleDeleteFromService: jest.fn(),
  handleScan: jest.fn(),
};

jest.mock('@/data/hooks/useMapsScreen', () => ({
  useMapsScreen: () => mockScreenState,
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
  mockScreenState.statuses = {};
  mockScreenState.syncedAt = null;
  mockScreenState.syncError = null;
  jest.clearAllMocks();
});

describe('MapsScreen', () => {
  it('shows the empty state with a way to the scanner', async () => {
    await render(<MapsScreen />);

    expect(screen.getByText('My maps')).toBeTruthy();
    expect(screen.getByText('No maps yet')).toBeTruthy();
    expect(
      screen.getByText('Scan a spot with the camera, then build a map from the capture.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Scan a spot'));
    expect(mockScreenState.handleScan).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Updated/)).toBeNull();
  });

  it('lists captures with their build status and when it was checked', async () => {
    mockScreenState.captures = [makeCapture()];
    mockScreenState.statuses = {
      'capture_2026-10-06_145900': { kind: 'running', jobId: 'job_000000000001' },
    };
    mockScreenState.syncedAt = '2026-11-15T11:59:20Z';

    await render(<MapsScreen />);

    expect(screen.getByText('6 Oct, 14:59')).toBeTruthy();
    expect(screen.getByText('Building')).toBeTruthy();
    expect(screen.getByText('Updated 40 s ago')).toBeTruthy();
    expect(screen.queryByText('No maps yet')).toBeNull();
  });

  it('says when the service cannot be reached and retries on request', async () => {
    mockScreenState.captures = [makeCapture()];
    mockScreenState.syncError =
      "Can't reach the service. Check the internet connection and try again.";

    await render(<MapsScreen />);

    expect(
      screen.getByText("Can't reach the service. Check the internet connection and try again."),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockScreenState.refresh).toHaveBeenCalledTimes(1);
  });

  it('spins Try again while the statuses are read again', async () => {
    mockScreenState.captures = [makeCapture()];
    mockScreenState.syncError = "Can't reach the service.";
    mockScreenState.isRefreshing = true;

    await render(<MapsScreen />);

    expect(screen.getByLabelText('Try again').props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
    mockScreenState.isRefreshing = false;
  });

  it('opens Use on a computer from the header', async () => {
    await render(<MapsScreen />);

    await fireEvent.press(screen.getByLabelText('Use on a computer'));
    expect(mockScreenState.openConnect).toHaveBeenCalledTimes(1);
  });
});
