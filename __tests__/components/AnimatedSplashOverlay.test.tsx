import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/AnimatedSplashOverlay';

jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(async () => undefined) }));

// The fade runs on the UI thread; here its end is called by hand, as Reanimated would.
let mockFinishFade: ((finished: boolean) => void) | null = null;
jest.mock('react-native-reanimated', () => {
  const mock = jest.requireActual('react-native-reanimated/mock');
  class Keyframe {
    duration() {
      return this;
    }
    withCallback(callback: (finished: boolean) => void) {
      mockFinishFade = callback;
      return this;
    }
  }
  return { ...mock, Keyframe, default: { ...mock.default } };
});

afterEach(async () => {
  await cleanup();
  mockFinishFade = null;
});

describe('AnimatedSplashOverlay', () => {
  it('hands over from the native splash on the first layout, fades, then is gone', async () => {
    await render(<AnimatedSplashOverlay />);
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();

    const overlay = screen.root;
    if (!overlay) {
      throw new Error('the overlay did not render');
    }
    await fireEvent(overlay, 'layout', { nativeEvent: { layout: { width: 1, height: 1 } } });
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
    expect(mockFinishFade).not.toBeNull();

    // An interrupted fade keeps the overlay; a finished one removes it.
    await act(async () => mockFinishFade?.(false));
    expect(screen.toJSON()).not.toBeNull();
    await act(async () => mockFinishFade?.(true));
    expect(screen.toJSON()).toBeNull();
  });
});
