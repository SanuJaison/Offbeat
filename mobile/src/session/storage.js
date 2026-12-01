import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'offbeat.session.v2';
let queue = Promise.resolve();

// A single record avoids mismatched token pairs. Serial writes ensure logout wins
// over an earlier slow save when SecureStore finishes asynchronously.
function serial(operation) {
  const result = queue.then(operation, operation);
  queue = result.catch(() => {});
  return result;
}

export function readSession() {
  return serial(async () => {
    const raw = Platform.OS === 'web'
      ? (typeof window !== 'undefined' ? window.sessionStorage.getItem(KEY) : null)
      : await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed.accessToken === 'string' && typeof parsed.refreshToken === 'string' ? parsed : null;
    } catch { return null; }
  });
}

export function writeSession(tokens) {
  return serial(async () => {
    const value = JSON.stringify(tokens);
    if (Platform.OS === 'web') window.sessionStorage.setItem(KEY, value);
    else await SecureStore.setItemAsync(KEY, value);
  });
}

export function removeSession() {
  return serial(async () => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.sessionStorage.removeItem(KEY);
    } else await SecureStore.deleteItemAsync(KEY);
  });
}
