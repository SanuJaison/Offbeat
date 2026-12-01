import * as Location from 'expo-location';
import { api, ApiError } from './api';

export const visitStatusLabel = (status) => status === 'location-confirmed' ? 'Location-confirmed' : 'Unverified visit';
export const recordVisit = (body) => api('/visits', { method: 'POST', body });
export const confirmVisit = (body) => api('/visits/check-in', { method: 'POST', body });
export function getVisitHistory({ cursor, limit = 20 } = {}, options = {}) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set('cursor', cursor);
  return api(`/users/me/visits?${query}`, options);
}
export function localDateInput(value = new Date()) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function isValidVisitDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && localDateInput(date) === value && value <= localDateInput();
}

// Explicitly initiated, one-time reading. Do not cache or log these coordinates.
export async function visitLocationFix() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new ApiError('Location access wasn’t allowed. You can still record an unverified visit or share your experience.', { code: 'location_permission' });
  let timer;
  try {
    const reading = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest, mayShowUserSettingsDialog: true }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new ApiError('We couldn’t get a precise location in time. Try outside, or record an unverified visit instead.', { code: 'location_timeout' })), 25000); }),
    ]);
    const { latitude, longitude, accuracy } = reading.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100 || !Number.isFinite(reading.timestamp)) throw new ApiError('This reading isn’t precise enough to confirm a visit. Try outside, or record an unverified visit.', { code: 'location_accuracy' });
    return { latitude, longitude, accuracy, timestamp: reading.timestamp };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Your location couldn’t be read. Check location services or continue with an unverified visit.', { code: 'location_unavailable' });
  } finally { clearTimeout(timer); }
}
