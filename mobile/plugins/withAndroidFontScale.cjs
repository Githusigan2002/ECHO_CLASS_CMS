const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

// Keep the React root alive when Android applies the owner's text-size setting.
// React Native still reads the new configuration and emits updated dimensions.
function applyFontScale(androidManifest) {
  const activity = AndroidConfig.Manifest.getMainActivityOrThrow(androidManifest);
  const changes = new Set((activity.$['android:configChanges'] || '').split('|').filter(Boolean));
  changes.add('fontScale');
  activity.$['android:configChanges'] = [...changes].join('|');
  return androidManifest;
}

module.exports = function withAndroidFontScale(config) {
  return withAndroidManifest(config, result => {
    result.modResults = applyFontScale(result.modResults);
    return result;
  });
};
module.exports.applyFontScale = applyFontScale;
