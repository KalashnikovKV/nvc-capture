import { CameraView, useCameraPermissions } from 'expo-camera';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components';
import { t } from '@/res';

import { styles } from './ConnectScreen.styles';
import type { QrScannerProps } from './ConnectScreen.types';

/** The camera for the sign-in QR code, or a way to allow the camera first. */
export function QrScanner({ isChecking, onScanned, textColor }: QrScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission) {
    return <ActivityIndicator style={styles.cameraBox} />;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.cameraBox, styles.cameraMissing]}>
        <Text style={[styles.lead, styles.center, { color: textColor }]}>
          {t('connect.cameraNeeded')}
        </Text>
        {permission.canAskAgain ? (
          <Button label={t('connect.allowCamera')} onPress={() => void requestPermission()} />
        ) : (
          <Button label={t('connect.openSettings')} onPress={() => void Linking.openSettings()} />
        )}
      </View>
    );
  }

  return (
    <View style={styles.cameraBox}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={isChecking ? undefined : onScanned}
      />
      <View style={styles.frame} pointerEvents="none" />
      <View style={styles.cameraCaption} pointerEvents="none">
        {isChecking ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.cameraCaptionText}>{t('connect.aim')}</Text>
        )}
      </View>
    </View>
  );
}
