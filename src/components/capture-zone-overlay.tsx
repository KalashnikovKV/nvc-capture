import { Platform, StyleSheet, Text, View } from 'react-native';

import type { CaptureZoneStatus } from 'expo-nvc-capture';

interface CaptureZoneOverlayProps {
  viewportWidth: number;
  viewportHeight: number;
  isRecording: boolean;
  zone?: CaptureZoneStatus;
  zoneLocked?: boolean;
  zonePlaced?: boolean;
}

/**
 * Minimal screen hints only. The 1×1 m zone is rendered in AR on the detected surface.
 */
export function CaptureZoneOverlay({
  isRecording,
  zonePlaced,
}: CaptureZoneOverlayProps) {
  const showPlacementHint = !isRecording && Platform.OS === 'ios' && zonePlaced === false;
  const showReadyHint = !isRecording && Platform.OS === 'ios' && zonePlaced !== false;

  if (!showPlacementHint && !showReadyHint && !isRecording) {
    return null;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      {showPlacementHint ? (
        <Text style={styles.hint}>
          Наведите камеру на пол — зелёный квадрат появится в AR
        </Text>
      ) : null}

      {showReadyHint ? (
        <Text style={styles.hintReady}>Зелёный квадрат на полу — разместите объект внутри</Text>
      ) : null}

      {isRecording ? (
        <Text style={styles.hintRecording}>Медленно обойдите зону — оранжевый квадрат зафиксирован</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    paddingBottom: 180,
    paddingHorizontal: 24,
  },
  hint: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  hintReady: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  hintRecording: {
    color: '#FFB74D',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
