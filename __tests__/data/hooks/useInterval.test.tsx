import { act, cleanup, renderHook } from '@testing-library/react-native';

import { useInterval } from '@/data/hooks';

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

describe('useInterval', () => {
  it('ticks while enabled, uses the latest callback and stops when disabled', async () => {
    jest.useFakeTimers();
    const first = jest.fn();
    const second = jest.fn();
    const hook = await renderHook(
      ({ callback, enabled }: { callback: () => void; enabled: boolean }) =>
        useInterval(callback, 1000, enabled),
      { initialProps: { callback: first, enabled: true } },
    );

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(first).toHaveBeenCalledTimes(1);

    await hook.rerender({ callback: second, enabled: true });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(second).toHaveBeenCalledTimes(1);

    await hook.rerender({ callback: second, enabled: false });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(second).toHaveBeenCalledTimes(1);
  });
});
