import { Text } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorBoundary } from '@/components/error-boundary';

let crash = true;

function Boom() {
  if (crash) {
    throw new Error('sensor failed');
  }
  return <Text>Съёмка снова на экране</Text>;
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
        <Boom message="sensor failed" />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Что-то пошло не так')).toBeTruthy();
    expect(screen.getByText('sensor failed')).toBeTruthy();
    expect(view.toJSON()).toMatchSnapshot();

    crash = false;
    await fireEvent.press(screen.getByLabelText('Попробовать снова'));

    expect(screen.getByText('Съёмка снова на экране')).toBeTruthy();
    expect(screen.queryByText('Что-то пошло не так')).toBeNull();
    consoleError.mockRestore();
  });
});
