const {
  withInfoPlist,
  withAndroidManifest,
  AndroidConfig,
} = require('expo/config-plugins');

const CAMERA_USAGE =
  'NVC Capture needs the camera for AR room scanning and synchronized pose logging.';
const MIC_USAGE = 'NVC Capture records audio with room scan videos.';

function withNvcCapture(config) {
  config = withInfoPlist(config, (config) => {
    config.modResults.NSCameraUsageDescription = CAMERA_USAGE;
    config.modResults.NSMicrophoneUsageDescription = MIC_USAGE;
    config.modResults.UIRequiredDeviceCapabilities = ['arkit'];
    return config;
  });

  config = withAndroidManifest(config, (config) => {
    const manifest = config.modResults;
    AndroidConfig.Permissions.ensurePermissions(manifest, [
      'android.permission.CAMERA',
      'android.permission.RECORD_AUDIO',
    ]);

    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      'com.google.ar.core',
      'required',
    );

    if (!manifest.manifest['uses-feature']) {
      manifest.manifest['uses-feature'] = [];
    }

    const features = manifest.manifest['uses-feature'];
    const hasArFeature = features.some(
      (item) => item.$?.['android:name'] === 'android.hardware.camera.ar',
    );

    if (!hasArFeature) {
      features.push({
        $: {
          'android:name': 'android.hardware.camera.ar',
          'android:required': 'true',
        },
      });
    }

    return config;
  });

  return config;
}

module.exports = withNvcCapture;
