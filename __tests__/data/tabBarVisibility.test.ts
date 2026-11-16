import { act, cleanup, renderHook } from '@testing-library/react-native';

import { setTabBarHidden, useTabBarHidden } from '@/data/tabBarVisibility';

afterEach(async () => {
  await cleanup();
  setTabBarHidden(false);
});

describe('tab bar visibility', () => {
  it('tells every reader when the scan screen hides or shows the tabs', async () => {
    const first = await renderHook(() => useTabBarHidden());
    const second = await renderHook(() => useTabBarHidden());
    expect(first.result.current).toBe(false);

    await act(async () => {
      setTabBarHidden(true);
    });
    expect(first.result.current).toBe(true);
    expect(second.result.current).toBe(true);

    await act(async () => {
      setTabBarHidden(true);
      setTabBarHidden(false);
    });
    expect(first.result.current).toBe(false);

    await first.unmount();
    await act(async () => {
      setTabBarHidden(true);
    });
    expect(second.result.current).toBe(true);
  });
});
