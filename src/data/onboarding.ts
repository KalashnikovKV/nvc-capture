import * as FileSystem from 'expo-file-system/legacy';

const ONBOARDING_FLAG = `${FileSystem.documentDirectory}onboarding_complete.json`;

export async function hasCompletedOnboarding(): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(ONBOARDING_FLAG);
    return info.exists;
  } catch {
    return false;
  }
}

export async function markOnboardingComplete(): Promise<void> {
  await FileSystem.writeAsStringAsync(
    ONBOARDING_FLAG,
    JSON.stringify({ completedAt: new Date().toISOString() }),
  );
}
