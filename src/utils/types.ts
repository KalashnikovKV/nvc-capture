export interface Store<T> {
  get: () => T;
  set: (next: T | ((current: T) => T)) => void;
  use: () => T;
}

export interface ConfirmActionOptions {
  title: string;
  message: string;
  confirmLabel: string;
  /** Red confirm button for actions that delete or disconnect. */
  destructive?: boolean;
  onConfirm: () => void;
}
