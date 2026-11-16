import type { CaptureResult } from 'expo-nvc-capture';
import { Alert } from 'react-native';

import { t } from '@/res';
import { confirmAction, errorMessage } from '@/utils';

/** Share the capture zip (AirDrop, Files…) after a warning about what it holds. */
export function confirmAndShareCapture(
  capture: CaptureResult,
  share: (capture: CaptureResult) => Promise<void>,
): void {
  confirmAction({
    title: t('share.confirmTitle'),
    message: t('share.confirmMessage'),
    confirmLabel: t('share.confirmAction'),
    onConfirm: () => {
      void share(capture).catch((error: unknown) => {
        Alert.alert(t('share.failed'), errorMessage(error, t('share.failedHint')));
      });
    },
  });
}
