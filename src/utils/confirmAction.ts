import { Alert } from 'react-native';

import { t } from '@/res';

import type { ConfirmActionOptions } from './types';

/** Ask before an action that cannot be undone; Cancel does nothing. */
export function confirmAction({
  title,
  message,
  confirmLabel,
  destructive = false,
  onConfirm,
}: ConfirmActionOptions): void {
  Alert.alert(title, message, [
    { text: t('common.cancel'), style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
