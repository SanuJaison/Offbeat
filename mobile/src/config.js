/**
 * The API runs on your computer. A phone on the same Wi-Fi reaches it through the
 * computer's LAN address, never through "localhost".
 */
const configuredUrl = process.env.EXPO_PUBLIC_API_URL;

if (__DEV__ && !configuredUrl) {
  console.warn(
    '[config] EXPO_PUBLIC_API_URL is not set. Falling back to localhost, which a physical phone cannot reach. Copy mobile/.env.example to mobile/.env and use your computer LAN address.',
  );
}

export const API_URL = (configuredUrl || 'http://localhost:4000/api').replace(/\/+$/, '');
