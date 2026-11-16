import type { ConfigContext, ExpoConfig } from 'expo/config';

// The Apple team that signs builds for a phone is personal, so it comes from .env.local
// (APPLE_TEAM_ID) instead of app.json. Without it the native project has no team, as in CI.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  ios: {
    ...config.ios,
    appleTeamId: process.env.APPLE_TEAM_ID || undefined,
  },
});
