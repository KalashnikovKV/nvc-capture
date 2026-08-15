/** Reject absolute paths, parent traversal, and platform-specific separators. */
export function isSafeRelativePath(relativePath: string): boolean {
  if (!relativePath || relativePath.startsWith('/') || relativePath.includes('\\')) {
    return false;
  }

  const segments = relativePath.split('/');
  return segments.every((segment) => segment.length > 0 && segment !== '.' && segment !== '..');
}

export function joinCapturePath(directory: string, relativePath: string): string {
  if (!isSafeRelativePath(relativePath)) {
    throw new Error(`Unsafe relative path: "${relativePath}"`);
  }

  return directory.endsWith('/')
    ? `${directory}${relativePath}`
    : `${directory}/${relativePath}`;
}
