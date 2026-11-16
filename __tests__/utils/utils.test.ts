import { act, cleanup, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { confirmAction, createStore, errorMessage } from '@/utils';

type AlertButtons = { text?: string; style?: string; onPress?: () => void }[];

afterEach(async () => {
  await cleanup();
  jest.restoreAllMocks();
});

describe('errorMessage', () => {
  it('uses the message of an error and the fallback for anything else', () => {
    expect(errorMessage(new Error('Disk full'), 'fallback')).toBe('Disk full');
    expect(errorMessage(new Error(''), 'fallback')).toBe('fallback');
    expect(errorMessage('just a string', 'fallback')).toBe('fallback');
    expect(errorMessage(undefined, 'fallback')).toBe('fallback');
  });
});

describe('confirmAction', () => {
  it('asks first and runs the action only on confirm', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const onConfirm = jest.fn();

    confirmAction({
      title: 'Delete this capture?',
      message: 'It will be removed from this phone.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm,
    });

    const [title, message, buttons] = alert.mock.calls[0];
    expect(title).toBe('Delete this capture?');
    expect(message).toBe('It will be removed from this phone.');
    const [cancel, confirm] = buttons as AlertButtons;
    expect(cancel).toEqual(expect.objectContaining({ text: 'Cancel', style: 'cancel' }));
    expect(confirm).toEqual(expect.objectContaining({ text: 'Delete', style: 'destructive' }));
    expect(onConfirm).not.toHaveBeenCalled();

    confirm.onPress?.();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('createStore', () => {
  it('shares a value between readers and skips no-op updates', async () => {
    const store = createStore({ count: 0 });
    const { result } = await renderHook(() => store.use());
    let renders = 0;
    const counter = await renderHook(() => {
      renders += 1;
      return store.use();
    });
    const rendersBefore = renders;

    await act(async () => {
      store.set((current) => ({ count: current.count + 1 }));
    });
    expect(result.current).toEqual({ count: 1 });
    expect(counter.result.current).toEqual({ count: 1 });

    const same = store.get();
    await act(async () => {
      store.set(same);
    });
    expect(renders).toBe(rendersBefore + 1);
  });
});
