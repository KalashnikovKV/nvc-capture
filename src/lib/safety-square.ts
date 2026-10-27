import * as FileSystem from 'expo-file-system/legacy';

const SAFETY_SQUARE_FLAG = `${FileSystem.documentDirectory}safety_square.json`;

export async function readSafetySquare(): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(SAFETY_SQUARE_FLAG);
    if (!info.exists) {
      return true;
    }
    const payload = JSON.parse(await FileSystem.readAsStringAsync(SAFETY_SQUARE_FLAG)) as {
      enabled?: boolean;
    };
    return payload.enabled !== false;
  } catch {
    return true;
  }
}

export async function writeSafetySquare(enabled: boolean): Promise<void> {
  await FileSystem.writeAsStringAsync(SAFETY_SQUARE_FLAG, JSON.stringify({ enabled }));
}
