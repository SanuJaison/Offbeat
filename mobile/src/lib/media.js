import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ApiError } from './api-client';

export async function pickAvatar() {
  // Web must open the picker directly from the press to retain user activation.
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new ApiError('Allow photo access in your device settings to choose a profile photo.', { code: 'photo_permission' });
    }
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.85,
    selectionLimit: 1,
  });
  return result.canceled ? null : result.assets?.[0] || null;
}

export async function avatarFormData(asset) {
  if (!asset?.uri) throw new ApiError('Choose a profile photo first.', { code: 'missing_photo' });
  if (asset.fileSize > 5 * 1024 * 1024) {
    throw new ApiError('Choose a photo smaller than 5 MB.', { code: 'photo_too_large' });
  }
  const type = asset.mimeType || 'image/jpeg';
  const name = asset.fileName || `avatar.${type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'}`;
  const body = new FormData();
  if (Platform.OS === 'web') {
    const file = asset.file || await (await fetch(asset.uri)).blob();
    if (file.size > 5 * 1024 * 1024) throw new ApiError('Choose a photo smaller than 5 MB.', { code: 'photo_too_large' });
    body.append('avatar', file, name);
  } else {
    body.append('avatar', { uri: asset.uri, type, name });
  }
  return body;
}
