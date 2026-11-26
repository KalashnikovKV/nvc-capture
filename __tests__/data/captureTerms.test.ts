import * as FileSystem from 'expo-file-system/legacy';

import { acceptedTermsVersion, acceptTerms, hasAcceptedCurrentTerms } from '@/data/captureTerms';
import { TERMS_VERSION } from '@/res';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  getInfoAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(async () => undefined),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('capture terms', () => {
  it('are not accepted on a new phone', async () => {
    getInfoAsync.mockResolvedValue({ exists: false });

    await expect(acceptedTermsVersion()).resolves.toBeNull();
    await expect(hasAcceptedCurrentTerms()).resolves.toBe(false);
  });

  it('remember the version accepted, and a new text asks again', async () => {
    await acceptTerms();
    const [path, text] = writeAsStringAsync.mock.calls[0];
    expect(path).toBe('/documents/capture_terms.json');
    expect(JSON.parse(text)).toEqual({ version: TERMS_VERSION, acceptedAt: expect.any(String) });

    getInfoAsync.mockResolvedValue({ exists: true });
    readAsStringAsync.mockResolvedValueOnce(text);
    await expect(hasAcceptedCurrentTerms()).resolves.toBe(true);
    readAsStringAsync.mockResolvedValueOnce(JSON.stringify({ version: '2026-01-01' }));
    await expect(hasAcceptedCurrentTerms()).resolves.toBe(false);
  });

  it.each(['not json', 'null', '{"version": 5}'])(
    'count a broken record as not accepted: %s',
    async (text) => {
      getInfoAsync.mockResolvedValue({ exists: true });
      readAsStringAsync.mockResolvedValue(text);

      await expect(acceptedTermsVersion()).resolves.toBeNull();
    },
  );
});
