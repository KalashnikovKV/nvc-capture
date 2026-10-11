import { act, cleanup, renderHook, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { useCapturesScreen } from '@/hooks/use-captures-screen';
import { captureRepository, type SavedCapture } from '@/lib/capture-repository';
import { openMapsInBrowser } from '@/lib/open-maps-browser';
import { confirmAndShareCapture } from '@/lib/share-capture';

jest.mock('expo-router', () => {
  const React = require('react');
  return {
    useFocusEffect: (effect: () => void) => {
      React.useEffect(() => {
        effect();
      }, [effect]);
    },
  };
});

jest.mock('@/lib/capture-repository', () => ({
  captureRepository: {
    listCaptures: jest.fn(),
    deleteCapture: jest.fn(),
    shareCaptureBundle: jest.fn(),
  },
}));

jest.mock('@/lib/open-maps-browser', () => ({
  openMapsInBrowser: jest.fn(),
}));

jest.mock('@/lib/share-capture', () => ({
  confirmAndShareCapture: jest.fn(),
}));

const listCaptures = captureRepository.listCaptures as jest.Mock;
const deleteCapture = captureRepository.deleteCapture as jest.Mock;

function makeCapture(id: string, preflightOk: boolean): SavedCapture {
  return {
    captureId: id,
    directory: `/documents/captures/${id}`,
    videoPath: `/documents/captures/${id}/video.mp4`,
    posesPath: `/documents/captures/${id}/poses.json`,
    metadataPath: `/documents/captures/${id}/metadata.json`,
    durationSec: 22,
    poseCount: 186,
    depthFrameCount: 186,
    floorDetected: true,
    preflightOk,
    savedAt: '2026-10-06T11:59:00.000Z',
  };
}

afterEach(async () => {
  await cleanup();
});

describe('useCapturesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  it('shows only captures that passed preflight', async () => {
    const ready = makeCapture('capture_2026-10-06_145900', true);
    listCaptures.mockResolvedValue([
      ready,
      makeCapture('capture_2026-10-06_150000', false),
    ]);

    const { result } = await renderHook(() => useCapturesScreen());

    await waitFor(() => {
      expect(result.current.captures).toEqual([ready]);
    });
    expect(result.current.isRefreshing).toBe(false);
  });

  it('keeps an empty list when every capture failed preflight', async () => {
    listCaptures.mockResolvedValue([makeCapture('capture_2026-10-06_150000', false)]);

    const { result } = await renderHook(() => useCapturesScreen());

    await waitFor(() => {
      expect(listCaptures).toHaveBeenCalled();
    });
    expect(result.current.captures).toEqual([]);
  });

  it('reloads the list after a successful delete', async () => {
    const ready = makeCapture('capture_2026-10-06_145900', true);
    listCaptures.mockResolvedValueOnce([ready]).mockResolvedValueOnce([]);
    deleteCapture.mockResolvedValue(undefined);

    const { result } = await renderHook(() => useCapturesScreen());
    await waitFor(() => {
      expect(result.current.captures).toEqual([ready]);
    });

    await act(async () => {
      result.current.handleDelete(ready);
    });

    await waitFor(() => {
      expect(result.current.captures).toEqual([]);
    });
    expect(deleteCapture).toHaveBeenCalledWith(ready.captureId);
  });

  it('reports a delete failure and leaves the list in place', async () => {
    const ready = makeCapture('capture_2026-10-06_145900', true);
    listCaptures.mockResolvedValue([ready]);
    deleteCapture.mockRejectedValue(new Error('disk'));

    const { result } = await renderHook(() => useCapturesScreen());
    await waitFor(() => {
      expect(result.current.captures).toEqual([ready]);
    });

    await act(async () => {
      result.current.handleDelete(ready);
    });

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Ошибка', 'disk');
    });
    expect(result.current.captures).toEqual([ready]);
  });

  it('asks for confirmation before sending a bundle', async () => {
    listCaptures.mockResolvedValue([]);
    const ready = makeCapture('capture_2026-10-06_145900', true);
    const { result } = await renderHook(() => useCapturesScreen());

    await waitFor(() => {
      expect(listCaptures).toHaveBeenCalled();
    });

    await act(async () => {
      result.current.handleSend(ready);
    });

    expect(confirmAndShareCapture).toHaveBeenCalledWith(ready, expect.any(Function));
  });

  it('opens the browser from the maps list', async () => {
    listCaptures.mockResolvedValue([]);
    const { result } = await renderHook(() => useCapturesScreen());

    await act(async () => {
      await result.current.loadCaptures();
    });

    await act(async () => {
      result.current.handleOpenBrowser();
    });

    expect(openMapsInBrowser).toHaveBeenCalled();
  });
});
