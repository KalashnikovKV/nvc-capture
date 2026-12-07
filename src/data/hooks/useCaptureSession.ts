import { useEffect, useMemo, useRef, useState } from 'react';

import {
  ExpoNvcCaptureModule,
  type CaptureResult,
  type CaptureStatusEvent,
} from 'expo-nvc-capture';

import { shouldTriggerAutoStop } from '@/data';

import type { CaptureSession, UseCaptureSessionOptions } from './types';

const DEFAULT_STATUS: CaptureStatusEvent = {
  isRecording: false,
  durationSec: 0,
  poseCount: 0,
  trackingState: 'notAvailable',
  trackingReason: 'Initializing',
  trackingReasonCode: 'initializing',
};

export function useCaptureSession(options: UseCaptureSessionOptions = {}): CaptureSession {
  const { enabled = true, onAutoStop } = options;
  const [status, setStatus] = useState<CaptureStatusEvent>(DEFAULT_STATUS);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSupported = useMemo(() => ExpoNvcCaptureModule.isSupported(), []);
  const onAutoStopRef = useRef(onAutoStop);
  const autoStopTriggeredRef = useRef(false);

  useEffect(() => {
    onAutoStopRef.current = onAutoStop;
  }, [onAutoStop]);

  useEffect(() => {
    if (!enabled) {
      // Reset readiness when the hook is disabled (e.g. screen blur).
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional session teardown
      setIsReady(false);
      return;
    }

    if (!isSupported) {
      return;
    }

    ExpoNvcCaptureModule.resumeSessionIfNeeded?.();

    const subscription = ExpoNvcCaptureModule.addListener('onStatusUpdate', (event) => {
      // The preview reports ten times a second; the screen renders only when something changed.
      setStatus((current) => (JSON.stringify(current) === JSON.stringify(event) ? current : event));
      if (event.trackingState !== 'notAvailable') {
        setIsReady(true);
      }
    });

    const initial = ExpoNvcCaptureModule.getStatus();
    setStatus(initial);
    if (initial.trackingState !== 'notAvailable') {
      setIsReady(true);
    }

    return () => subscription.remove();
  }, [enabled, isSupported]);

  const startRecording = async (safetySquare = true, invisibleWalls = true) => {
    setError(null);
    await ExpoNvcCaptureModule.startRecording(safetySquare, invisibleWalls);
  };

  const stopRecording = async (): Promise<CaptureResult> => {
    setError(null);
    return ExpoNvcCaptureModule.stopRecording();
  };

  useEffect(() => {
    if (!status.isRecording) {
      autoStopTriggeredRef.current = false;
      return;
    }

    if (
      !shouldTriggerAutoStop({
        enabled,
        isRecording: status.isRecording,
        durationSec: status.durationSec,
        alreadyTriggered: autoStopTriggeredRef.current,
      })
    ) {
      return;
    }

    autoStopTriggeredRef.current = true;
    void onAutoStopRef.current?.();
  }, [enabled, status.durationSec, status.isRecording]);

  return {
    status,
    isReady,
    isSupported,
    error,
    setError,
    startRecording,
    stopRecording,
  };
}
