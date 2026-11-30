import { client } from './client';

export async function fetchPlaces(filters = {}) {
  const { q, category, mood, budget, environment, city, page = 1, limit = 20 } = filters;

  const params = { page, limit };
  if (q) params.q = q;
  if (category) params.category = category;
  if (mood) params.mood = mood;
  if (budget) params.budget = budget;
  if (environment) params.environment = environment;
  if (city) params.city = city;

  const { data } = await client.get('/places', { params });
  return data.data;
}

export async function fetchPlace(slug) {
  const { data } = await client.get(`/places/${encodeURIComponent(slug)}`);
  return data.data.place;
}

export async function fetchPlaceOptions() {
  const { data } = await client.get('/places/options');
  return data.data;
}

/** Multipart create. Screening and upload can take a while, so the timeout is generous. */
export async function createPlace(form) {
  const { data } = await client.post('/places', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return data.data.place;
}

/** Adds photos to an existing place, including the Calicut seeds. */
export async function addPlacePhotos(slug, assets) {
  const form = new FormData();
  assets.forEach((asset, index) => {
    form.append('photos', {
      uri: asset.uri,
      name: asset.fileName || `place-${index + 1}.jpg`,
      type: asset.mimeType || 'image/jpeg',
    });
  });

  const { data } = await client.post(`/places/${encodeURIComponent(slug)}/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return data.data.place;
}
