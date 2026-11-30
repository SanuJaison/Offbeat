import axios from 'axios';

import { API_URL } from '../config';

export const client = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

let accessToken = null;
let refreshHandler = null;
let refreshPromise = null;

export function setAccessToken(token) {
  accessToken = token ?? null;
}

/** AuthProvider registers the function that can mint a new access token. */
export function setRefreshHandler(handler) {
  refreshHandler = handler ?? null;
}

client.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

/**
 * When an access token expires, refresh once and replay the original request.
 * Parallel 401s share a single refresh call instead of starting several.
 */
client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const canRefresh =
      error.response?.status === 401 &&
      config &&
      !config._retried &&
      !config.skipAuthRefresh &&
      typeof refreshHandler === 'function';

    if (!canRefresh) throw error;

    config._retried = true;

    if (!refreshPromise) {
      refreshPromise = refreshHandler().finally(() => {
        refreshPromise = null;
      });
    }

    const token = await refreshPromise;
    config.headers = { ...config.headers, Authorization: `Bearer ${token}` };
    return client(config);
  },
);
