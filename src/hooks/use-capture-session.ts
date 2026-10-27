import { useEffect, useMemo, useRef, useState } from 'react';

import { ExpoNvcCaptureModule, type CaptureResult, type CaptureStatusEvent } from 'expo-nvc-capture';

import { shouldTriggerAutoStop } from '@/lib/capture-session';

const DEFAULT_STATUS: CaptureStatusEvent = {
  isRecording: false,
  durationSec: 0,
  poseCount: 0,
  trackingState: 'notAvailable',
  trackingReason: 'Initializing',
  trackingReasonCode: 'initializing',
};

export interface UseCaptureSessionOptions {
  enabled?: boolean;
  onAutoStop?: () => void | Promise<void>;
}

export function useCaptureSession(options: UseCaptureSessionOptions = {}) {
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

    let mounted = true;

    const subscription = ExpoNvcCaptureModule.addListener('onStatusUpdate', (event) => {
      setStatus(event);
      if (event.trackingState !== 'notAvailable') {
        setIsReady(true);
      }
    });

    if (mounted) {
      const initial = ExpoNvcCaptureModule.getStatus();
      setStatus(initial);
      if (initial.trackingState !== 'notAvailable') {
        setIsReady(true);
      }
    }

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [enabled, isSupported]);

  const startRecording = async (safetySquare = true) => {
    setError(null);
    await ExpoNvcCaptureModule.startRecording(safetySquare);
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
