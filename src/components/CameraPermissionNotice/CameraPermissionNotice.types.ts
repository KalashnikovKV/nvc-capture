export interface CameraPermissionNoticeProps {
  /** Camera access was refused: only Settings can turn it on again. */
  onOpenSettings: () => void;
}
