import type { PreflightResult, SavedCapture } from '@/data';

export interface CaptureResultSheetProps {
  visible: boolean;
  preflight: PreflightResult | null;
  capture: SavedCapture | null;
  onBuild: () => void;
  onClose: () => void;
  onReshoot: () => void;
}

export interface SheetColors {
  background: string;
  title: string;
  subtitle: string;
  rowBackground: string;
  rowBorder: string;
  ok: string;
  secondaryText: string;
  errorBoxBackground: string;
  errorBoxBorder: string;
  errorBoxText: string;
}

export interface MetricRowProps {
  label: string;
  value: string;
  colors: SheetColors;
  ok?: boolean;
}

export interface HowToScanProps {
  colors: SheetColors;
}
