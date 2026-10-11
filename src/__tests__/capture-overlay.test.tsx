import { cleanup, render, screen } from '@testing-library/react-native';

import { CaptureOverlay, CapturePlaceholder } from '@/components/capture-overlay';

afterEach(async () => {
  await cleanup();
});

describe('CaptureOverlay', () => {
  it('shows the title, AR status, steps, and a single hint', async () => {
    await render(
      <CaptureOverlay
        activeStep="recording"
        hint="Медленно обойдите зону по кругу, покажите все углы."
        trackingStatus={{ label: 'AR готов', tone: 'ok' }}
        isExpoGo={false}
      />,
    );

    expect(screen.getByText('Сканирование')).toBeTruthy();
    expect(screen.getByLabelText('AR готов')).toBeTruthy();
    expect(screen.getByText('Зона')).toBeTruthy();
    expect(screen.getByText('Запись')).toBeTruthy();
    expect(screen.getByText('Обход')).toBeTruthy();
    expect(screen.getByText('Проверка')).toBeTruthy();
    expect(screen.getByText('Медленно обойдите зону по кругу, покажите все углы.')).toBeTruthy();
    expect(screen.queryByText(/Expo Go/)).toBeNull();
  });

  it('hides the hint row when the step has nothing to say', async () => {
    await render(
      <CaptureOverlay
        activeStep="ready-to-record"
        hint=""
        trackingStatus={{ label: 'AR готов', tone: 'ok' }}
        isExpoGo={false}
      />,
    );

    expect(screen.queryByText('Подождите — AR-камера запускается…')).toBeNull();
  });

  it('shows the Expo Go warning only on a native Expo Go session', async () => {
    await render(
      <CaptureOverlay
        activeStep="find-zone"
        hint="Подождите — AR-камера запускается…"
        trackingStatus={{ label: 'AR недоступен', tone: 'error' }}
        isExpoGo
      />,
    );

    expect(screen.getByText(/Expo Go не поддерживает AR-модуль/)).toBeTruthy();
  });
});

describe('CapturePlaceholder', () => {
  it('explains that AR is unavailable', async () => {
    await render(<CapturePlaceholder />);

    expect(screen.getByText('AR недоступен')).toBeTruthy();
    expect(screen.getByText(/development build/)).toBeTruthy();
  });
});
