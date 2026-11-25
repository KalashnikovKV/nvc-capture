import * as FileSystem from 'expo-file-system/legacy';

import { readSafetySquare, writeSafetySquare } from '@/data/safetySquare';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  getInfoAsync: jest.fn(),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;

describe('safety square setting', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stays on when the operator has not chosen yet', async () => {
    getInfoAsync.mockResolvedValue({ exists: false });

    await expect(readSafetySquare()).resolves.toBe(true);
  });

  it('reads a saved off switch', async () => {
    getInfoAsync.mockResolvedValue({ exists: true });
    readAsStringAsync.mockResolvedValue(JSON.stringify({ enabled: false }));

    await expect(readSafetySquare()).resolves.toBe(false);
  });

  it('stays on when the saved switch cannot be read', async () => {
    getInfoAsync.mockResolvedValue({ exists: true });
    readAsStringAsync.mockResolvedValue('not json');

    await expect(readSafetySquare()).resolves.toBe(true);
  });

  it('stores the switch for the next capture', async () => {
    writeAsStringAsync.mockResolvedValue(undefined);

    await writeSafetySquare(false);

    expect(writeAsStringAsync).toHaveBeenCalledWith(
      '/documents/safety_square.json',
      JSON.stringify({ enabled: false }),
    );
  });
});
