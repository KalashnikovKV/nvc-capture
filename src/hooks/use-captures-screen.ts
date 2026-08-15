import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { t } from '@/i18n';
import { captureRepository, type SavedCapture } from '@/lib/capture-repository';
import { confirmAndShareCapture } from '@/lib/share-capture';

export function useCapturesScreen() {
  const [captures, setCaptures] = useState<SavedCapture[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadCaptures = useCallback(async () => {
    setIsRefreshing(true);
    try {
      setCaptures(await captureRepository.listCaptures());
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCaptures();
    }, [loadCaptures]),
  );

  const handleShare = useCallback((capture: SavedCapture) => {
    confirmAndShareCapture(capture, (entry) => captureRepository.shareCaptureBundle(entry));
  }, []);

  const handleDelete = useCallback(
    (capture: SavedCapture) => {
      void captureRepository
        .deleteCapture(capture.captureId)
        .then(() => loadCaptures())
        .catch((deleteError) => {
          Alert.alert(
            t('common.error'),
            deleteError instanceof Error ? deleteError.message : t('captures.deleteFailed'),
          );
        });
    },
    [loadCaptures],
  );

  return {
    captures,
    isRefreshing,
    loadCaptures,
    handleShare,
    handleDelete,
  };
}
