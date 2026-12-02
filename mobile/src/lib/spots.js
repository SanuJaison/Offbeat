import { Platform, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { api, ApiError } from './api';

export const categoryIcons = { 'food-drinks': 'coffee', 'work-study': 'book-open', nature: 'sun', hangouts: 'users', adventure: 'navigation', relaxation: 'wind', shopping: 'shopping-bag', activities: 'activity', other: 'compass' };
export const categoryLabel = (id) => ({ 'food-drinks': 'Food & drinks', 'work-study': 'Work & study', nature: 'Nature', hangouts: 'Hangouts', adventure: 'Adventure', relaxation: 'Relaxation', shopping: 'Shopping', activities: 'Activities', other: 'Other' }[id] || id || 'A little discovery');
export const priceOptions = [{ id: 'free', label: 'Free' }, { id: 'budget', label: 'Budget-friendly' }, { id: 'moderate', label: 'Moderate' }, { id: 'premium', label: 'A little extra' }];
export const priceLabel = (id) => priceOptions.find((item) => item.id === id)?.label || 'Price not shared';

export function getSpots(filters = {}, options = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && (!Array.isArray(value) || value.length)) query.set(key, Array.isArray(value) ? value.join(',') : String(value));
  });
  return api(`/spots?${query}`, { auth: false, ...options });
}
export const getSpot = (id, options = {}) => api(`/spots/${encodeURIComponent(id)}`, { auth: false, ...options });
export function getMapSpots(filters = {}, options = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') query.set(key, Array.isArray(value) ? value.join(',') : String(value)); });
  return api(`/spots/map?${query}`, options);
}
export const getLocationSuggestions = (query, options = {}) => api(`/locations/search?q=${encodeURIComponent(query)}&limit=8`, options);

export async function chooseSpotPhotos(limit = 6) {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new ApiError('Allow photo access in your device settings, then try again.', { code: 'photo_permission' });
  }
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: limit, quality: 0.85, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible });
  if (result.canceled) return [];
  const assets = (result.assets || []).slice(0, limit);
  for (const asset of assets) {
    if (asset.fileSize > 5 * 1024 * 1024) throw new ApiError('Each photo must be smaller than 5 MB. Choose a smaller image.', { code: 'photo_too_large' });
    if (asset.mimeType && !['image/jpeg', 'image/png', 'image/webp'].includes(asset.mimeType)) throw new ApiError('Choose JPEG, PNG or WebP photos.', { code: 'invalid_image' });
  }
  return assets;
}

export async function uploadSpotPhotos(assets) {
  const body = new FormData();
  for (const [index, asset] of assets.entries()) {
    const type = asset.mimeType || 'image/jpeg';
    const name = asset.fileName || `spot-${index}.${type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'}`;
    if (Platform.OS === 'web') {
      const file = asset.file || await (await fetch(asset.uri)).blob();
      if (file.size > 5 * 1024 * 1024) throw new ApiError('Each photo must be smaller than 5 MB.', { code: 'photo_too_large' });
      body.append('photos', file, name);
    } else body.append('photos', { uri: asset.uri, type, name });
  }
  return api('/media/photos', { method: 'POST', body, timeoutMs: 90000 });
}

// A one-time foreground reading, requested only after an explicit button press.
export async function currentCoordinates() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new ApiError('Location access is off. You can still search, browse, or enter a place’s coordinates yourself.', { code: 'location_permission' });
  let timer;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new ApiError('Finding your location took too long. Try outdoors or enter the coordinates manually.', { code: 'location_timeout' })), 20000); }),
    ]);
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('We couldn’t find your location. Check that location services are on, or enter the coordinates yourself.', { code: 'location_unavailable' });
  } finally { clearTimeout(timer); }
}

export function mapUrl(spot, directions = false) {
  const coordinates = spot.coordinates;
  const point = coordinates && Number.isFinite(coordinates.latitude) && Number.isFinite(coordinates.longitude)
    ? `${coordinates.latitude},${coordinates.longitude}` : `${spot.name || ''} ${spot.address || ''}`.trim();
  return directions
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(point)}`;
}
export const openSpotMap = (spot, directions = false) => Linking.openURL(mapUrl(spot, directions));
