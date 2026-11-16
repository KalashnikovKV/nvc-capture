const {
  withInfoPlist,
  withAndroidManifest,
  AndroidConfig,
} = require('expo/config-plugins');

// Used only when the app sets no text of its own: the app also uses the camera for QR codes.
const CAMERA_USAGE =
  'The camera records a scan of a spot for the map and reads the sign-in QR code on your computer.';

function withNvcCapture(config) {
  const withPlist = withInfoPlist(config, (plistConfig) => {
    plistConfig.modResults.NSCameraUsageDescription ??= CAMERA_USAGE;
    plistConfig.modResults.UIRequiredDeviceCapabilities = ['arkit'];
    return plistConfig;
  });

  return withAndroidManifest(withPlist, (manifestConfig) => {
    const manifest = manifestConfig.modResults;
    AndroidConfig.Permissions.ensurePermissions(manifest, ['android.permission.CAMERA']);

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

    return manifestConfig;
  });
}

module.exports = withNvcCapture;
