import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { CaptureResultSheet } from '@/components';
import type { PreflightResult, SavedCapture } from '@/data';

function makeCapture(overrides: Partial<SavedCapture> = {}): SavedCapture {
  return {
    captureId: 'capture_2026-10-06_145900',
    directory: '/documents/captures/capture_2026-10-06_145900',
    videoPath: '/documents/captures/capture_2026-10-06_145900/video.mp4',
    posesPath: '/documents/captures/capture_2026-10-06_145900/poses.json',
    metadataPath: '/documents/captures/capture_2026-10-06_145900/metadata.json',
    durationSec: 22.4,
    poseCount: 186,
    depthFrameCount: 186,
    floorDetected: true,
    preflightOk: true,
    savedAt: '2026-10-06T11:59:00.000Z',
    ...overrides,
  };
}

afterEach(async () => {
  await cleanup();
});

describe('CaptureResultSheet', () => {
  it('renders nothing until a capture and a preflight result exist', async () => {
    await render(
      <CaptureResultSheet
        visible
        preflight={null}
        capture={null}
        onBuild={jest.fn()}
        onClose={jest.fn()}
        onReshoot={jest.fn()}
      />,
    );

    expect(screen.queryByText('Capture looks good')).toBeNull();
    expect(screen.queryByText('Recapture needed')).toBeNull();
  });

  it('shows the metrics, Build map and Close for a good capture', async () => {
    const onBuild = jest.fn();
    const onClose = jest.fn();
    const preflight: PreflightResult = { ok: true, issues: [] };

    await render(
      <CaptureResultSheet
        visible
        preflight={preflight}
        capture={makeCapture()}
        onBuild={onBuild}
        onClose={onClose}
        onReshoot={jest.fn()}
      />,
    );

    expect(screen.getByText('Capture looks good')).toBeTruthy();
    expect(screen.getByText('22 s')).toBeTruthy();
    expect(screen.getByText('LiDAR · 186 frames')).toBeTruthy();
    expect(screen.getByText('found')).toBeTruthy();
    expect(screen.queryByText('Scan again')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Build a map from this capture'));
    expect(onBuild).toHaveBeenCalledTimes(1);

    const closeButtons = screen.getAllByLabelText('Close and keep the capture in My maps');
    expect(closeButtons).toHaveLength(2);
    await fireEvent.press(closeButtons[1]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a swipe down like on Close', async () => {
    const onClose = jest.fn();

    await render(
      <CaptureResultSheet
        visible
        preflight={{ ok: true, issues: [] }}
        capture={makeCapture()}
        onBuild={jest.fn()}
        onClose={onClose}
        onReshoot={jest.fn()}
      />,
    );

    let sheet = screen.getByText('Capture looks good').parent;
    while (sheet && sheet.props.presentationStyle === undefined) {
      sheet = sheet.parent;
    }
    expect(sheet?.props.presentationStyle).toBe('pageSheet');
    expect(sheet?.props.allowSwipeDismissal).toBe(true);

    await fireEvent(screen.getByText('Capture looks good'), 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('marks missing depth and floor without failing the capture', async () => {
    await render(
      <CaptureResultSheet
        visible
        preflight={{ ok: true, issues: [] }}
        capture={makeCapture({ depthFrameCount: 0, floorDetected: false })}
        onBuild={jest.fn()}
        onClose={jest.fn()}
        onReshoot={jest.fn()}
      />,
    );

    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.getByText('not found')).toBeTruthy();
  });

  it('lists every reason, shows how to scan and offers only Scan again', async () => {
    const onReshoot = jest.fn();

    await render(
      <CaptureResultSheet
        visible
        preflight={{
          ok: false,
          issues: [
            { code: 'orbit_too_small', message: 'Walk all the way around the spot.' },
            {
              code: 'zone_too_large',
              message: 'The area is too large. Scan a spot about 80×80 cm.',
            },
          ],
        }}
        capture={makeCapture({ preflightOk: false })}
        onBuild={jest.fn()}
        onClose={jest.fn()}
        onReshoot={onReshoot}
      />,
    );

    expect(screen.getByText('Recapture needed')).toBeTruthy();
    expect(screen.getByText('This capture cannot make a map:')).toBeTruthy();
    expect(screen.getByText('Walk all the way around the spot.')).toBeTruthy();
    expect(screen.getByText('The area is too large. Scan a spot about 80×80 cm.')).toBeTruthy();
    expect(screen.getByText('How to scan')).toBeTruthy();
    expect(
      screen.getByLabelText('A square spot on the floor with a walking circle around it'),
    ).toBeTruthy();
    expect(screen.getByText('Tap Record and walk slowly all the way around it.')).toBeTruthy();
    expect(screen.queryByLabelText('Build a map from this capture')).toBeNull();

    // A failed take is not kept: neither Close nor Scan again promises it in My maps.
    expect(screen.getAllByLabelText('Close and scan the spot again')).toHaveLength(2);
    expect(screen.queryByLabelText('Close and keep the capture in My maps')).toBeNull();
    await fireEvent.press(screen.getByText('Scan again'));
    expect(onReshoot).toHaveBeenCalledTimes(1);
  });
});
