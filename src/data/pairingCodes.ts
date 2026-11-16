import { PAIRING_CODE_ALPHABET, PAIRING_CODE_LENGTH, PAIRING_QR_PATTERN } from '@/res';

/** KQ7P-4XHM or kq7p 4xhm → KQ7P4XHM; null if it cannot be a code. */
export function readPairingCode(text: string): string | null {
  const code = text.replace(/[\s-]/g, '').toUpperCase();
  const foreign = [...code].some((char) => !PAIRING_CODE_ALPHABET.includes(char));
  if (code.length !== PAIRING_CODE_LENGTH || foreign) {
    return null;
  }
  return code;
}

/** True for the sign-in QR code of NVC Maps; any other QR code is ignored. */
export function isPairingQr(text: string): boolean {
  return PAIRING_QR_PATTERN.test(text.trim());
}
