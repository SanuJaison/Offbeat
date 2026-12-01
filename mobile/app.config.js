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
  const googleServicesFile = value('GOOGLE_SERVICES_JSON') || config.android?.googleServicesFile;
  const plugins = (config.plugins || []).filter((plugin) => !['expo-notifications', 'react-native-maps', '@maplibre/maplibre-react-native'].includes(entryName(plugin)));
  plugins.push(['expo-notifications', {
    ...options('expo-notifications'),
    defaultChannel: 'offbeat-activity',
    enableBackgroundRemoteNotifications: false,
  }]);
  plugins.push('@maplibre/maplibre-react-native');
  return {
    ...config,
    plugins,
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
    extra: { ...config.extra, maps: { provider: 'openfreemap' }, ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : {}) },
  };
};
