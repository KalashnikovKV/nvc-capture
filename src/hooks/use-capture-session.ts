import { useEffect, useMemo, useState } from 'react';

import { ExpoNvcCaptureModule, type CaptureResult, type CaptureStatusEvent } from 'expo-nvc-capture';

import { MAX_RECORDING_DURATION_SEC } from '@/lib/capture-zone';

const DEFAULT_STATUS: CaptureStatusEvent = {
  isRecording: false,
  durationSec: 0,
  poseCount: 0,
  trackingState: 'notAvailable',
  trackingReason: 'Initializing',
};

export function useCaptureSession(enabled = true) {
  const [status, setStatus] = useState<CaptureStatusEvent>(DEFAULT_STATUS);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSupported = useMemo(() => ExpoNvcCaptureModule.isSupported(), []);

  useEffect(() => {
    if (!enabled) {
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

  const startRecording = async () => {
    setError(null);
    await ExpoNvcCaptureModule.startRecording();
  };

  const stopRecording = async (): Promise<CaptureResult> => {
    setError(null);
    return ExpoNvcCaptureModule.stopRecording();
  };

  useEffect(() => {
    if (!enabled || !status.isRecording || status.durationSec < MAX_RECORDING_DURATION_SEC) {
      return;
    }

    void (async () => {
      try {
        await stopRecording();
      } catch {
        // handled by capture screen
      }
    })();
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
