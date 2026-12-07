export type PoseSource = 'arkit' | 'arcore' | 'unknown';

export type Transform4x4 = [
  [number, number, number, number],
  [number, number, number, number],
  [number, number, number, number],
  [number, number, number, number],
];

export interface PoseFrame {
  timestamp_sec: number;
  transform: Transform4x4;
}

export interface CoordinateSystem {
  up_axis: 'Y';
  units: 'meters';
  convention: 'camera_to_world';
}

export interface PosesDocument {
  schema_version: '1.0.0';
  coordinate_system: CoordinateSystem;
  source: PoseSource;
  frames: PoseFrame[];
}

export interface CameraIntrinsics {
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

export interface FloorPlane {
  y: number;
  normal: [number, number, number];
  center: [number, number, number];
  extent: [number, number];
  classification: string;
  source: string;
  anchor_id: string;
}

export interface DepthMetadata {
  available: boolean;
  source?: string;
  format?: 'float32_le';
  units?: 'meters';
  width?: number;
  height?: number;
  frame_count?: number;
  index?: string;
  intrinsics?: CameraIntrinsics;
}

export interface DepthFrameEntry {
  timestamp_sec: number;
  depth_file: string;
  confidence_file?: string;
}

export interface DepthIndexDocument {
  schema_version: '1.0.0';
  source: string;
  format: 'float32_le';
  units: 'meters';
  width: number;
  height: number;
  confidence_format: 'uint8';
  intrinsics?: CameraIntrinsics;
  frames: DepthFrameEntry[];
}

export interface ZoneAnchorMetadata {
  size_m: number;
  center: [number, number, number];
  transform?: Transform4x4;
  source?: string;
  locked_at_recording_start?: boolean;
}

export interface CaptureMetadata {
  capture_mode: string;
  device_model: string;
  os_version: string;
  video_fps: number;
  video_width: number;
  video_height: number;
  duration_sec: number;
  horizontal_fov_deg: number;
  camera_intrinsics?: CameraIntrinsics;
  floor_plane?: FloorPlane;
  depth?: DepthMetadata;
  zone_anchor?: ZoneAnchorMetadata;
  safety_square?: boolean;
  invisible_walls?: boolean;
  recorded_at: string;
}

export interface CaptureResult {
  captureId: string;
  directory: string;
  videoPath: string;
  posesPath: string;
  metadataPath: string;
  durationSec: number;
  poseCount: number;
  depthFrameCount: number;
  floorDetected: boolean;
  depthIndexPath?: string;
}

export type TrackingState = 'normal' | 'limited' | 'notAvailable';

export type TrackingReasonCode =
  | ''
  | 'initializing'
  | 'excessive_motion'
  | 'insufficient_features'
  | 'insufficient_light'
  | 'relocalizing'
  | 'limited_unknown'
  | 'unavailable'
  | 'permission_denied'
  | 'session_stopped'
  | 'tracking_paused'
  | 'tracking_stopped'
  | 'preview_hidden'
  | 'waiting_preview'
  | 'bad_state';

export interface CaptureZoneStatus {
  pathLengthM: number;
  horizontalSpanXM: number;
  horizontalSpanZM: number;
  maxHorizontalSpanM: number;
  yawCoverageDeg: number;
}

export interface CaptureStatusEvent {
  isRecording: boolean;
  durationSec: number;
  poseCount: number;
  trackingState: TrackingState;
  trackingReason?: string;
  trackingReasonCode?: TrackingReasonCode;
  zone?: CaptureZoneStatus;
  depthSupported?: boolean;
  depthFrameCount?: number;
  floorDetected?: boolean;
  floorY?: number;
  zoneLocked?: boolean;
  zonePlaced?: boolean;
  zoneCenter?: [number, number, number];
  /** Horizontal distance from camera to locked zone center (meters). iOS only. */
  distanceFromZoneCenterM?: number;
}

export interface ExpoNvcCaptureModuleEvents {
  onStatusUpdate: (event: CaptureStatusEvent) => void;
  [key: string]: (event: CaptureStatusEvent) => void;
}

export interface ExpoNvcCaptureViewProps {
  style?: object;
  collapsable?: boolean;
}
