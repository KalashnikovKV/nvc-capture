import * as FileSystem from 'expo-file-system/legacy';

/**
 * A map option of this phone, kept in a small file in the documents: on until the user turns it
 * off, and on again when the file cannot be read, as the build does without the option.
 */
export async function readMapOption(name: string): Promise<boolean> {
  const file = `${FileSystem.documentDirectory}${name}.json`;
  try {
    const info = await FileSystem.getInfoAsync(file);
    if (!info.exists) {
      return true;
    }
    const payload = JSON.parse(await FileSystem.readAsStringAsync(file)) as { enabled?: boolean };
    return payload.enabled !== false;
  } catch {
    return true;
  }
}

export async function writeMapOption(name: string, enabled: boolean): Promise<void> {
  await FileSystem.writeAsStringAsync(
    `${FileSystem.documentDirectory}${name}.json`,
    JSON.stringify({ enabled }),
  );
}
