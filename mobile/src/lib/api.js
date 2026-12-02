import { Platform } from 'react-native';
import { ApiError, createApiClient } from './api-client';
import { resolveApiUrl } from './api-url';

export const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, { platform: Platform.OS, location: typeof window === 'undefined' ? undefined : window.location });
export const apiClient = createApiClient({ baseUrl: API_URL });
export const api = apiClient.request;
export const getCatalog = () => api('/catalog', { auth: false });
export { ApiError };
