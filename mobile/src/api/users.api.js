import { client } from './client';

export async function fetchInterests() {
  const { data } = await client.get('/users/interests');
  return data.data.interests;
}

export async function fetchProfile(username) {
  const { data } = await client.get(`/users/${encodeURIComponent(username)}`);
  return data.data.user;
}

export async function updateProfile(payload) {
  const { data } = await client.patch('/users/me', payload);
  return data.data.user;
}

/**
 * React Native's FormData accepts a `{ uri, name, type }` part, which axios passes
 * to the native uploader. The server validates the actual bytes, so `type` is only
 * a hint.
 */
export async function uploadAvatar(asset) {
  const form = new FormData();
  form.append('avatar', {
    uri: asset.uri,
    name: asset.fileName || 'avatar.jpg',
    type: asset.mimeType || 'image/jpeg',
  });

  const { data } = await client.post('/users/me/avatar', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return data.data.user;
}
