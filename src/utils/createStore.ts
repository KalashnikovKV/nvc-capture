import { useSyncExternalStore } from 'react';

import type { Store } from './types';

/** A tiny shared state outside React: screens read it with use() and re-render on set(). */
export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();

  const get = () => value;
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const set = (next: T | ((current: T) => T)) => {
    const updated = typeof next === 'function' ? (next as (current: T) => T)(value) : next;
    if (Object.is(updated, value)) {
      return;
    }
    value = updated;
    for (const listener of listeners) {
      listener();
    }
  };
  const use = () => useSyncExternalStore(subscribe, get, get);

  return { get, set, use };
}
