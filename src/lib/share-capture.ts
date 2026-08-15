import { Alert } from 'react-native';

import type { CaptureResult } from 'expo-nvc-capture';

import { t } from '@/i18n';

export function showShareError(error: unknown): void {
  Alert.alert(
    t('capture.shareFailed'),
    error instanceof Error ? error.message : t('capture.shareFailedHint'),
  );
}

export function confirmAndShareCapture(
  capture: CaptureResult,
  share: (capture: CaptureResult) => Promise<void>,
): void {
  Alert.alert(t('share.confirmTitle'), t('share.confirmMessage'), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('share.confirmAction'),
      onPress: () => {
        void share(capture).catch(showShareError);
      },
    },
  ]);
}
