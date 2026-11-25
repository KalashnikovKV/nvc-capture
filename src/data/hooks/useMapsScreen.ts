import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import {
  buildMap,
  cancelBuild,
  captureRepository,
  confirmAndShareCapture,
  deleteFromService,
  getCaptureStatus,
  hasActiveJobs,
  refreshJobs,
  useMapBuilds,
  type SavedCapture,
} from '@/data';
import { ScreenName, type AppNavigationProp } from '@/navigation/types';
import { AGO_TICK_MS, JOB_POLL_MS, t } from '@/res';
import { errorMessage } from '@/utils';

import type { MapsScreenState } from './types';
import { useInterval } from './useInterval';

export function useMapsScreen(): MapsScreenState {
  const navigation = useNavigation<AppNavigationProp>();
  const builds = useMapBuilds();
  const [captures, setCaptures] = useState<SavedCapture[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [workingCaptureIds, setWorkingCaptureIds] = useState<ReadonlySet<string>>(new Set());

  /** The card of a capture spins while something it asked for runs: a delete, a share file. */
  const whileWorking = useCallback(<T>(captureId: string, work: Promise<T>): Promise<T> => {
    setWorkingCaptureIds((current) => new Set(current).add(captureId));
    return work.finally(() =>
      setWorkingCaptureIds((current) => {
        const next = new Set(current);
        next.delete(captureId);
        return next;
      }),
    );
  }, []);

  // A capture list that cannot be read keeps the one on screen; the next focus tries again.
  const loadCaptures = useCallback(async () => {
    try {
      const saved = await captureRepository.listCaptures();
      setCaptures(saved.filter((capture) => capture.preflightOk));
    } catch (listError) {
      console.error('Could not read the captures', listError);
    }
  }, []);

  /** Pull to refresh: the captures on the phone and their builds on the service. */
  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([loadCaptures(), refreshJobs()]);
    } finally {
      setIsRefreshing(false);
      setNow(Date.now());
    }
  }, [loadCaptures]);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      void loadCaptures();
      void refreshJobs();
      return () => setIsFocused(false);
    }, [loadCaptures]),
  );

  // While a map is queued or building, ask the service again; "Updated 20 s ago" keeps counting.
  useInterval(() => void refreshJobs(), JOB_POLL_MS, isFocused && hasActiveJobs(captures, builds));
  useInterval(() => setNow(Date.now()), AGO_TICK_MS, isFocused);

  const handleDelete = useCallback(
    (capture: SavedCapture) => {
      void captureRepository
        .deleteCapture(capture.captureId)
        .then(loadCaptures)
        .catch((deleteError: unknown) => {
          Alert.alert(t('common.error'), errorMessage(deleteError, t('maps.deleteFailed')));
        });
    },
    [loadCaptures],
  );

  const handleDeleteFromService = useCallback(
    (capture: SavedCapture, jobId: string) => {
      void whileWorking(
        capture.captureId,
        deleteFromService(capture, jobId).then(loadCaptures),
      ).catch((deleteError: unknown) => {
        Alert.alert(
          t('common.error'),
          errorMessage(deleteError, t('maps.deleteFromServiceFailed')),
        );
      });
    },
    [loadCaptures, whileWorking],
  );

  return {
    captures,
    statuses: Object.fromEntries(
      captures.map((capture) => [capture.captureId, getCaptureStatus(capture, builds)]),
    ),
    syncedAt: builds.syncedAt,
    syncError: builds.syncError,
    now,
    isRefreshing,
    refresh,
    openConnect: () => navigation.navigate(ScreenName.Connect),
    handleBuild: (capture) => void buildMap(capture),
    handleCancelSending: (capture) => cancelBuild(capture.captureId),
    workingCaptureIds,
    handleShare: (capture) =>
      confirmAndShareCapture(capture, (entry) =>
        whileWorking(capture.captureId, captureRepository.shareCaptureBundle(entry)),
      ),
    handleDelete,
    handleDeleteFromService,
    handleScan: () => navigation.navigate(ScreenName.Scan),
  };
}
