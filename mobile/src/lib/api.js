import { Platform } from 'react-native';
import { ApiError, createApiClient } from './api-client';

function isLocalHost(host) {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' ||
    /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
}

function resolveApiUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
  // A LAN address in the native .env should not break localhost browser previews.
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    let configuredIsLocal = !configured;
    try { if (configured) configuredIsLocal = isLocalHost(new URL(configured).hostname); } catch { /* handled by requests */ }
    if (configuredIsLocal && isLocalHost(window.location.hostname)) {
      return `${window.location.protocol}//${window.location.hostname}:4000/api`;
    }
  }
  return configured || 'http://localhost:4000/api';
}

export const API_URL = resolveApiUrl();
export const apiClient = createApiClient({ baseUrl: API_URL });
export const api = apiClient.request;
export const getCatalog = () => api('/catalog', { auth: false });
export { ApiError };
