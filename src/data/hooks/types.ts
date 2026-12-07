import type { BarcodeScanningResult } from 'expo-camera';
import type { CaptureResult, CaptureStatusEvent } from 'expo-nvc-capture';

import type {
  CaptureStatus,
  Computer,
  PairingRequest,
  PreflightResult,
  SavedCapture,
  TrackingStatus,
  WizardStepId,
} from '../types';

export interface UseCaptureSessionOptions {
  /** False while camera access is missing: the session does not listen to the AR module. */
  enabled?: boolean;
  /** Called once when a take reaches the 30 s limit. */
  onAutoStop?: () => void | Promise<void>;
}

/** The AR capture session as the scan screen uses it. */
export interface CaptureSession {
  status: CaptureStatusEvent;
  isReady: boolean;
  isSupported: boolean;
  error: string | null;
  setError: (error: string | null) => void;
  startRecording: (safetySquare?: boolean, invisibleWalls?: boolean) => Promise<void>;
  stopRecording: () => Promise<CaptureResult>;
}

/** Everything the Scan tab shows and does, as useScanScreen returns it. */
export interface ScanScreenState {
  status: CaptureStatusEvent;
  isSupported: boolean;
  cameraGranted: boolean;
  error: string | null;
  isSaving: boolean;
  resultVisible: boolean;
  lastCapture: SavedCapture | null;
  lastPreflight: PreflightResult | null;
  onboardingVisible: boolean;
  /** The capture terms wait for an answer: first launch, or a new text. */
  termsVisible: boolean;
  activeStep: WizardStepId;
  hint: string;
  trackingStatus: TrackingStatus;
  /** True while a take is recorded or saved: the tabs are hidden and the button moves down. */
  tabsHidden: boolean;
  isExpoGo: boolean;
  recordDisabled: boolean;
  recordLabel: string;
  handleRecordPress: () => Promise<void>;
  handleCancelRecording: () => Promise<void>;
  handleBuildMap: () => void;
  dismissResult: () => void;
  openCameraSettings: () => void;
  handleOnboardingComplete: () => void;
  handleTermsAccepted: () => void;
}

/** Everything the My maps tab shows and does, as useMapsScreen returns it. */
export interface MapsScreenState {
  captures: SavedCapture[];
  statuses: Record<string, CaptureStatus>;
  syncedAt: string | null;
  syncError: string | null;
  now: number;
  isRefreshing: boolean;
  /** Captures whose card waits for a delete from the service or a share file. */
  workingCaptureIds: ReadonlySet<string>;
  refresh: () => Promise<void>;
  openConnect: () => void;
  handleBuild: (capture: SavedCapture) => void;
  handleCancelSending: (capture: SavedCapture) => void;
  handleShare: (capture: SavedCapture) => void;
  handleDelete: (capture: SavedCapture) => void;
  /** Delete the capture's map from the service, after the card asked the user. */
  handleDeleteFromService: (capture: SavedCapture, jobId: string) => void;
  handleScan: () => void;
}

/** Everything the Settings tab shows and does, as useSettingsScreen returns it. */
export interface SettingsScreenState {
  safetySquare: boolean;
  invisibleWalls: boolean;
  computers: Computer[] | null;
  computersError: string | null;
  isLoadingComputers: boolean;
  /** The computer being signed out, while its request runs. */
  disconnectingId: number | null;
  loadComputers: () => Promise<void>;
  handleSafetySquareChange: (enabled: boolean) => void;
  handleInvisibleWallsChange: (enabled: boolean) => void;
  handleDisconnect: (computer: Computer) => void;
  openConnect: () => void;
  openPrivacy: () => void;
}

/** Steps of Use on a computer. */
export const ConnectStep = {
  Scan: 'scan',
  Code: 'code',
  Confirm: 'confirm',
  Done: 'done',
} as const;

export type ConnectStep = (typeof ConnectStep)[keyof typeof ConnectStep];

/** Everything the Use on a computer screen shows and does, as useConnectScreen returns it. */
export interface ConnectScreenState {
  step: ConnectStep;
  code: string;
  request: PairingRequest | null;
  isBusy: boolean;
  error: string | null;
  serviceHost: string | null;
  handleQrScanned: (result: BarcodeScanningResult) => void;
  handleCodeChange: (text: string) => void;
  handleCodeSubmit: () => void;
  handleApprove: () => Promise<void>;
  goToStep: (step: ConnectStep) => void;
  close: () => void;
}
