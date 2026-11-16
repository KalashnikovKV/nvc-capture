import type { BarcodeScanningResult } from 'expo-camera';

export interface QrScannerProps {
  isChecking: boolean;
  onScanned: (result: BarcodeScanningResult) => void;
  textColor: string;
}
