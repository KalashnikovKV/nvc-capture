import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { ArUnavailableNotice, CaptureOverlay } from '@/components';

afterEach(async () => {
  await cleanup();
});

describe('CaptureOverlay', () => {
  it('shows the title, AR status, steps, and a single hint', async () => {
    await render(
      <CaptureOverlay
        activeStep="recording"
        hint="Walk slowly around the spot and show every side."
        trackingStatus={{ label: 'AR ready', tone: 'ok' }}
        isExpoGo={false}
      />,
    );

    expect(screen.getByText('Scan')).toBeTruthy();
    expect(screen.getByLabelText('AR ready')).toBeTruthy();
    expect(screen.getByText('Spot')).toBeTruthy();
    expect(screen.getByText('Record')).toBeTruthy();
    expect(screen.getByText('Walk')).toBeTruthy();
    expect(screen.getByText('Check')).toBeTruthy();
    expect(screen.getByText('Walk slowly around the spot and show every side.')).toBeTruthy();
    expect(screen.queryByText(/Expo Go/)).toBeNull();
    // The legend of the coverage dots belongs to a take, not to the steps before it.
    expect(screen.queryByText('no dots — come closer')).toBeNull();
  });

  it('hides the hint row when the step has nothing to say', async () => {
    await render(
      <CaptureOverlay
        activeStep="ready-to-record"
        hint=""
        trackingStatus={{ label: 'AR ready', tone: 'ok' }}
        isExpoGo={false}
      />,
    );

    expect(screen.queryByText('Wait — the AR camera is starting…')).toBeNull();
  });

  it('shows the Expo Go warning only on a native Expo Go session', async () => {
    await render(
      <CaptureOverlay
        activeStep="find-zone"
        hint="Wait — the AR camera is starting…"
        trackingStatus={{ label: 'AR unavailable', tone: 'error' }}
        isExpoGo
      />,
    );

    expect(screen.getByText(/Expo Go cannot run the AR module/)).toBeTruthy();
  });
});

describe('CaptureOverlay while recording', () => {
  it('swaps the steps for one progress line and offers Cancel', async () => {
    const onCancel = jest.fn();
    await render(
      <CaptureOverlay
        activeStep="recording"
        hint="Keep walking around the spot for 3 s more"
        trackingStatus={{ label: 'AR ready', tone: 'ok' }}
        isExpoGo={false}
        isRecording
        durationSec={7.6}
        onCancel={onCancel}
      />,
    );

    expect(screen.queryByText('Spot')).toBeNull();
    expect(screen.queryByText('Scan')).toBeNull();
    expect(screen.getByText('7 / 30 s')).toBeTruthy();
    expect(screen.getByLabelText('7 seconds recorded. A map needs 10 to 30 seconds.')).toBeTruthy();
    expect(screen.getByText('Keep walking around the spot for 3 s more')).toBeTruthy();
    // What the coverage dots over the camera mean.
    expect(
      screen.getByLabelText(
        'Dots show what the depth sensor has measured: red a little, yellow more, green enough. Where there are no dots, come closer.',
      ),
    ).toBeTruthy();
    for (const label of ['a little', 'more', 'enough', 'no dots — come closer']) {
      expect(screen.getByText(label)).toBeTruthy();
    }

    await fireEvent.press(screen.getByLabelText('Cancel the recording and discard this take'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('keeps Cancel inactive while the take is being saved', async () => {
    const onCancel = jest.fn();
    await render(
      <CaptureOverlay
        activeStep="recording"
        hint=""
        trackingStatus={{ label: 'AR ready', tone: 'ok' }}
        isExpoGo={false}
        isRecording
        durationSec={30}
        cancelDisabled
        onCancel={onCancel}
      />,
    );

    expect(screen.getByText('30 / 30 s')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Cancel the recording and discard this take'));
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('ArUnavailableNotice', () => {
  it('explains that AR is unavailable', async () => {
    await render(<ArUnavailableNotice />);

    expect(screen.getByText('AR is not available')).toBeTruthy();
    expect(screen.getByText(/development app/)).toBeTruthy();
  });
});
