import * as FileSystem from 'expo-file-system/legacy';

import { TERMS_VERSION } from '@/res';

const TERMS_FILE = `${FileSystem.documentDirectory}capture_terms.json`;

/** The version of the capture terms accepted on this phone; null before they were. */
export async function acceptedTermsVersion(): Promise<string | null> {
  try {
    const info = await FileSystem.getInfoAsync(TERMS_FILE);
    if (!info.exists) {
      return null;
    }
    const payload = JSON.parse(await FileSystem.readAsStringAsync(TERMS_FILE)) as {
      version?: unknown;
    } | null;
    return typeof payload?.version === 'string' ? payload.version : null;
  } catch {
    return null;
  }
}

/** True when the terms this version of the app shows were accepted; a new text asks again. */
export async function hasAcceptedCurrentTerms(): Promise<boolean> {
  return (await acceptedTermsVersion()) === TERMS_VERSION;
}

/** Remember that the terms this version of the app shows were accepted. */
export async function acceptTerms(): Promise<void> {
  await FileSystem.writeAsStringAsync(
    TERMS_FILE,
    JSON.stringify({ version: TERMS_VERSION, acceptedAt: new Date().toISOString() }),
  );
}
