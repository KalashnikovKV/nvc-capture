import { Text } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorBoundary } from '@/components';

let crash = true;

function Boom() {
  if (crash) {
    throw new Error('sensor failed');
  }
  return <Text>The take is back on screen</Text>;
}

beforeEach(() => {
  crash = true;
});

afterEach(async () => {
  await cleanup();
});

describe('ErrorBoundary', () => {
  it('shows the failure and restores the screen after retry', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const view = await render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText('sensor failed')).toBeTruthy();
    expect(view.toJSON()).toMatchSnapshot();

    crash = false;
    await fireEvent.press(screen.getByLabelText('Try again'));

    expect(screen.getByText('The take is back on screen')).toBeTruthy();
    expect(screen.queryByText('Something went wrong')).toBeNull();
    consoleError.mockRestore();
  });

  it('keeps the stack out of the log of a release build', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const dev = Object.getOwnPropertyDescriptor(globalThis, '__DEV__');
    Object.defineProperty(globalThis, '__DEV__', { value: false, configurable: true });
    try {
      await render(
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>,
      );
      const own = consoleError.mock.calls.filter(([first]) => first === 'Unhandled UI error');
      expect(own).toEqual([['Unhandled UI error']]);
    } finally {
      if (dev) {
        Object.defineProperty(globalThis, '__DEV__', dev);
      }
      consoleError.mockRestore();
    }
  });
});
