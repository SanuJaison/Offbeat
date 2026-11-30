import { API_URL } from '../config';

// Stored media paths are relative to the API origin; absolute URLs pass through.
const API_ORIGIN = API_URL.replace(/\/api$/, '');

export function resolveMediaUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/')) return `${API_ORIGIN}${url}`;
  return url;
}
