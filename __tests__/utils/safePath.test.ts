import { isSafeRelativePath, joinSafePath } from '@/utils';

describe('safe paths', () => {
  it('accepts normal relative paths', () => {
    expect(isSafeRelativePath('depth/index.json')).toBe(true);
    expect(isSafeRelativePath('depth/000005.depth')).toBe(true);
  });

  it('rejects traversal and absolute paths', () => {
    expect(isSafeRelativePath('../secret.txt')).toBe(false);
    expect(isSafeRelativePath('depth/../../etc/passwd')).toBe(false);
    expect(isSafeRelativePath('/etc/passwd')).toBe(false);
    expect(isSafeRelativePath('depth\\000005.depth')).toBe(false);
    expect(isSafeRelativePath('')).toBe(false);
  });

  it('joins safe paths under capture directory', () => {
    expect(joinSafePath('/captures/foo', 'video.mp4')).toBe('/captures/foo/video.mp4');
  });

  it('throws for unsafe relative paths', () => {
    expect(() => joinSafePath('/captures/foo', '../escape')).toThrow(/Unsafe relative path/);
  });
});
