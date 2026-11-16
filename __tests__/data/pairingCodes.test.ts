import { isPairingQr, readPairingCode } from '@/data/pairingCodes';

describe('readPairingCode', () => {
  it('accepts the code as shown or as typed', () => {
    expect(readPairingCode('KQ7P-4XHM')).toBe('KQ7P4XHM');
    expect(readPairingCode(' kq7p 4xhm ')).toBe('KQ7P4XHM');
  });

  it('rejects wrong lengths and look-alike characters the codes never use', () => {
    expect(readPairingCode('KQ7P-4XH')).toBeNull();
    expect(readPairingCode('KQ7P-4XHMM')).toBeNull();
    expect(readPairingCode('KQ7P-4XH0')).toBeNull();
    expect(readPairingCode('KQ7P-4XHI')).toBeNull();
    expect(readPairingCode('')).toBeNull();
  });
});

describe('isPairingQr', () => {
  it('knows the sign-in QR code of NVC Maps', () => {
    expect(isPairingQr(`nvcmaps://pair?s=${'a'.repeat(43)}`)).toBe(true);
    expect(isPairingQr(` nvcmaps://pair?s=${'A_b-9'.repeat(8)} `)).toBe(true);
  });

  it('ignores any other QR code', () => {
    expect(isPairingQr('https://example.com')).toBe(false);
    expect(isPairingQr('nvcmaps://pair?s=short')).toBe(false);
    expect(isPairingQr(`nvcmaps://pair?s=${'a'.repeat(43)}&next=evil`)).toBe(false);
    expect(isPairingQr(`nvcmaps://other?s=${'a'.repeat(43)}`)).toBe(false);
  });
});
