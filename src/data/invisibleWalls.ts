import { readMapOption, writeMapOption } from './mapOption';

/** Invisible walls on the edges of the map, in its collision mesh: on unless turned off. */
export function readInvisibleWalls(): Promise<boolean> {
  return readMapOption('invisible_walls');
}

export function writeInvisibleWalls(enabled: boolean): Promise<void> {
  return writeMapOption('invisible_walls', enabled);
}
