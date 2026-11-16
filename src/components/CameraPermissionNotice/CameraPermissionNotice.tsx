import { View } from 'react-native';

import { t } from '@/res';

import { Button } from '../Button';
import { ThemedText } from '../ThemedText';
import { styles } from './CameraPermissionNotice.styles';
import type { CameraPermissionNoticeProps } from './CameraPermissionNotice.types';

/** Shown instead of the camera when camera access was refused. */
export function CameraPermissionNotice({ onOpenSettings }: CameraPermissionNoticeProps) {
  return (
    <View style={styles.container}>
      <ThemedText type="subtitle" style={styles.title}>
        {t('scan.cameraPermissionTitle')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.hint}>
        {t('scan.cameraPermissionHint')}
      </ThemedText>
      <Button label={t('scan.cameraPermissionAction')} onPress={onOpenSettings} />
    </View>
  );
}
