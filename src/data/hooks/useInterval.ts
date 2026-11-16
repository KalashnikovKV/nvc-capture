import { useEffect, useRef } from 'react';

/** Run the callback every delay ms while enabled; the latest callback is always used. */
export function useInterval(callback: () => void, delayMs: number, enabled = true): void {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const timer = setInterval(() => callbackRef.current(), delayMs);
    return () => clearInterval(timer);
  }, [delayMs, enabled]);
}
