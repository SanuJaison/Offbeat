// app.json remains the source for branding and platform identifiers.
// No credentials are fabricated, and local preview does not require release setup.
module.exports = ({ config }) => {
  const entryName = (entry) => Array.isArray(entry) ? entry[0] : entry;
  const options = (name) => {
    const entry = (config.plugins || []).find((plugin) => entryName(plugin) === name);
    return Array.isArray(entry) ? entry[1] || {} : {};
  };
  const value = (name) => process.env[name]?.trim();
  const projectId = value('EAS_PROJECT_ID') || config.extra?.eas?.projectId;
  const mapsOptions = options('react-native-maps');
  const androidMapKey = value('GOOGLE_MAPS_ANDROID_API_KEY') || mapsOptions.androidGoogleMapsApiKey || config.android?.config?.googleMaps?.apiKey;
  const androidMapsEnabled = /^AIza[\w-]{35}$/.test(androidMapKey || '');
  const googleServicesFile = value('GOOGLE_SERVICES_JSON') || config.android?.googleServicesFile;
  const plugins = (config.plugins || []).filter((plugin) => !['expo-notifications', 'react-native-maps'].includes(entryName(plugin)));
  plugins.push(['expo-notifications', {
    ...options('expo-notifications'),
    defaultChannel: 'offbeat-activity',
    enableBackgroundRemoteNotifications: false,
  }]);
  // iOS uses Apple Maps; no Google iOS key is needed for the current map view.
  if (androidMapKey || mapsOptions.iosGoogleMapsApiKey) {
    plugins.push(['react-native-maps', { ...mapsOptions, ...(androidMapKey ? { androidGoogleMapsApiKey: androidMapKey } : {}) }]);
  }
  return {
    ...config,
    plugins,
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
    extra: { ...config.extra, maps: { ...config.extra?.maps, androidEnabled: androidMapsEnabled }, ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : {}) },
  };
};
