import { client } from './client';

const noRefresh = { skipAuthRefresh: true };

export async function registerRequest(payload) {
  const { data } = await client.post('/auth/register', payload, noRefresh);
  return data.data;
}

export async function loginRequest(payload) {
  const { data } = await client.post('/auth/login', payload, noRefresh);
  return data.data;
}

export async function refreshRequest(refreshToken) {
  const { data } = await client.post('/auth/refresh', { refreshToken }, noRefresh);
  return data.data;
}

export async function meRequest() {
  const { data } = await client.get('/auth/me');
  return data.data.user;
}

export async function logoutRequest(refreshToken) {
  await client.post('/auth/logout', { refreshToken }, noRefresh);
}
