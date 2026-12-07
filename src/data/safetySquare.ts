import { readMapOption, writeMapOption } from './mapOption';

/** The white square under the map: on unless turned off in Settings. */
export function readSafetySquare(): Promise<boolean> {
  return readMapOption('safety_square');
}

export function writeSafetySquare(enabled: boolean): Promise<void> {
  return writeMapOption('safety_square', enabled);
}
