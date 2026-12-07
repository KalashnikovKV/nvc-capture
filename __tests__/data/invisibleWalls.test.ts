import * as FileSystem from 'expo-file-system/legacy';

import { readInvisibleWalls, writeInvisibleWalls } from '@/data/invisibleWalls';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  getInfoAsync: jest.fn(),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;

describe('invisible walls setting', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stays on until it is turned off, in its own file next to the safety square', async () => {
    getInfoAsync.mockResolvedValue({ exists: false });
    await expect(readInvisibleWalls()).resolves.toBe(true);

    getInfoAsync.mockResolvedValue({ exists: true });
    readAsStringAsync.mockResolvedValue(JSON.stringify({ enabled: false }));
    await expect(readInvisibleWalls()).resolves.toBe(false);

    writeAsStringAsync.mockResolvedValue(undefined);
    await writeInvisibleWalls(false);
    expect(writeAsStringAsync).toHaveBeenCalledWith(
      '/documents/invisible_walls.json',
      JSON.stringify({ enabled: false }),
    );
  });
});
