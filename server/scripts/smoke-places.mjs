import { readFile } from 'node:fs/promises';

import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Place } from '../src/models/Place.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';
import { reviewPhoto } from '../src/services/photoReview.service.js';
import { deleteImage } from '../src/services/storage.service.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run the smoke test against a production environment.');
  process.exit(1);
}

await connectDatabase();

const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function api(path, { method = 'GET', body, token, form } = {}) {
  const headers = {};
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, body: json, text };
}

const bedroomPhoto = await readFile(new URL('./fixtures/bedroom.jpg', import.meta.url));
const beachPhoto = await readFile(new URL('./fixtures/beach.jpg', import.meta.url));
const fishPhoto = await readFile(new URL('./fixtures/fish-boat.jpg', import.meta.url));
const birdPhoto = await readFile(new URL('./fixtures/bird-wetland.jpg', import.meta.url));

const suffix = Date.now().toString(36).slice(-6);
const placeName = `Smoke Park ${suffix}`;
const communityName = `Smoke Beach ${suffix}`;
const account = {
  username: `places_${suffix}`,
  email: `places_${suffix}@example.com`,
  password: 'Offbeat123!',
  displayName: 'Places Tester',
};

let placeId = null;
let communityPlace = null;
let userId = null;

function placeForm({ name, photo, category = 'beach' }) {
  const form = new FormData();
  form.append('name', name);
  form.append('description', 'A temporary test place beside the water.');
  form.append('category', category);
  form.append('moods', JSON.stringify(['peaceful']));
  form.append('budget', 'free');
  form.append('environment', 'outdoor');
  form.append('area', 'Test Area');
  form.append('city', 'Kozhikode');
  form.append('address', 'Backwater Road');
  form.append('lat', '11.26');
  form.append('lng', '75.78');
  if (photo) form.append('photos', new Blob([photo], { type: 'image/jpeg' }), 'photo.jpg');
  return form;
}

function photoForm(...buffers) {
  const form = new FormData();
  buffers.forEach((buffer, index) => {
    form.append('photos', new Blob([buffer], { type: 'image/jpeg' }), `photo-${index + 1}.jpg`);
  });
  return form;
}

try {
  const options = await api('/places/options');
  const data = options.body?.data;
  check(
    'place options expose categories, budgets, environments and moods',
    options.status === 200 &&
      Array.isArray(data?.categories) &&
      Array.isArray(data?.budgets) &&
      Array.isArray(data?.environments) &&
      Array.isArray(data?.moods),
    options.text,
  );
  check(
    'categories have keys and labels',
    data?.categories?.every((item) => item.key && item.label),
  );

  const roomReview = await reviewPhoto(bedroomPhoto, 'image/jpeg');
  check(
    'photo screening rejects a bedroom',
    !roomReview.ok && roomReview.code === 'private_interior',
    JSON.stringify(roomReview.bestBlock?.score),
  );

  const fishReview = await reviewPhoto(fishPhoto, 'image/jpeg');
  check(
    'photo screening accepts a fish-and-boat photo',
    fishReview.ok,
    JSON.stringify(fishReview.bestAllow),
  );

  const birdReview = await reviewPhoto(birdPhoto, 'image/jpeg');
  check(
    'photo screening accepts a bird-in-nature photo',
    birdReview.ok,
    JSON.stringify(birdReview.bestAllow),
  );

  const beachCafe = await reviewPhoto(beachPhoto, 'image/jpeg', { category: 'cafe' });
  check(
    'a beach photo is flagged for the Cafe category',
    !beachCafe.ok && beachCafe.code === 'category_mismatch',
    JSON.stringify(beachCafe.bestAllow),
  );

  const beachBeach = await reviewPhoto(beachPhoto, 'image/jpeg', { category: 'beach' });
  check('a beach photo matches the Beach category', beachBeach.ok);

  const fishCafe = await reviewPhoto(fishPhoto, 'image/jpeg', {
    category: 'cafe',
    categoryContext: 'existing',
  });
  check(
    'a fish-and-boat photo is flagged on a cafe place',
    !fishCafe.ok && fishCafe.code === 'category_mismatch',
  );

  const register = await api('/auth/register', { method: 'POST', body: account });
  check('register for place test returns 201', register.status === 201, register.text);
  userId = register.body?.data?.user?.id ?? null;
  const token = register.body?.data?.tokens?.accessToken;

  const anonymousCreate = await api('/places', { method: 'POST', form: placeForm({ name: communityName, photo: beachPhoto }) });
  check('creating a place requires a session', anonymousCreate.status === 401);

  const noPhoto = await api('/places', {
    method: 'POST',
    token,
    form: placeForm({ name: communityName }),
  });
  check(
    'a place needs at least one photo',
    noPhoto.status === 400 && Boolean(noPhoto.body.fields?.photos),
    noPhoto.text,
  );

  const wrongCategory = await api('/places', {
    method: 'POST',
    token,
    form: placeForm({ name: `Smoke Cafe ${suffix}`, photo: beachPhoto, category: 'cafe' }),
  });
  check(
    'a beach photo cannot be posted as a cafe',
    wrongCategory.status === 422 &&
      wrongCategory.body.code === 'category_mismatch' &&
      Boolean(wrongCategory.body.fields?.category),
    wrongCategory.text,
  );
  check(
    'category mismatch explains what the photo looks like',
    /beach|waterfront/i.test(wrongCategory.body.message ?? '') &&
      /cafe/i.test(wrongCategory.body.message ?? ''),
    wrongCategory.body.message,
  );

  const roomPost = await api('/places', {
    method: 'POST',
    token,
    form: placeForm({ name: communityName, photo: bedroomPhoto }),
  });
  check(
    'a room photo is rejected before anything is stored',
    roomPost.status === 422 &&
      roomPost.body.code === 'private_interior' &&
      Boolean(roomPost.body.fields?.photos),
    roomPost.text,
  );

  const created = await api('/places', {
    method: 'POST',
    token,
    form: placeForm({ name: communityName, photo: beachPhoto }),
  });
  check('a valid place is created', created.status === 201, created.text);
  communityPlace = created.body?.data?.place ?? null;
  check(
    'created place stores its photo',
    communityPlace?.photos?.length === 1 && Boolean(communityPlace.photos[0].url),
  );
  check('created place is marked as community content', communityPlace?.source === 'community');
  check(
    'created place is attributed to the signed-in user',
    communityPlace?.createdBy?.username === account.username,
  );

  const duplicate = await api('/places', {
    method: 'POST',
    token,
    form: placeForm({ name: communityName, photo: beachPhoto }),
  });
  check(
    'the same place name at the same spot is a duplicate',
    duplicate.status === 409 &&
      duplicate.body.code === 'duplicate_place' &&
      Boolean(duplicate.body.fields?.name),
    duplicate.text,
  );
  check(
    'duplicate response points at the existing place',
    duplicate.body?.meta?.existingPlace?.slug === communityPlace?.slug,
    duplicate.text,
  );

  const anonymousPhoto = await api(`/places/${communityPlace?.slug}/photos`, {
    method: 'POST',
    form: photoForm(fishPhoto),
  });
  check('adding a photo requires a session', anonymousPhoto.status === 401);

  const addFish = await api(`/places/${communityPlace?.slug}/photos`, {
    method: 'POST',
    token,
    form: photoForm(fishPhoto),
  });
  check(
    'a fish-and-boat photo can be added to an existing place',
    addFish.status === 201 && addFish.body.data.place.photos.length === 2,
    addFish.text,
  );
  if (addFish.status === 201) communityPlace = addFish.body.data.place;

  const addRoom = await api(`/places/${communityPlace?.slug}/photos`, {
    method: 'POST',
    token,
    form: photoForm(bedroomPhoto),
  });
  check(
    'a room photo is rejected when adding to an existing place',
    addRoom.status === 422 && addRoom.body.code === 'private_interior',
    addRoom.text,
  );

  const tooMany = await api(`/places/${communityPlace?.slug}/photos`, {
    method: 'POST',
    token,
    form: photoForm(beachPhoto, beachPhoto, beachPhoto),
  });
  check(
    'adding past the photo limit is rejected with a useful message',
    tooMany.status === 400 && Boolean(tooMany.body.fields?.photos),
    tooMany.text,
  );

  const publicDetail = await api(`/places/${communityPlace?.slug}`);
  check(
    'the new place is readable publicly',
    publicDetail.status === 200 && publicDetail.body.data.place.name === communityName,
    publicDetail.text,
  );
  check(
    'the added fish photo is public',
    publicDetail.status === 200 && publicDetail.body.data.place.photos.length === 2,
    publicDetail.text,
  );

  const createdDirect = await Place.create({
    name: placeName,
    slug: `smoke-park-${suffix}`,
    nameKey: placeName.toLowerCase(),
    description: 'A temporary test place near the backwaters.',
    category: 'park',
    moods: ['peaceful'],
    budget: 'free',
    environment: 'outdoor',
    address: 'Backwater Road',
    area: 'Test Area',
    city: 'Smokeville',
    location: { type: 'Point', coordinates: [75.78, 11.25] },
  });
  placeId = createdDirect.id;

  const list = await api('/places?limit=50');
  check('place list returns 200', list.status === 200, list.text);
  check(
    'place list includes the test place',
    list.body?.data?.items?.some((item) => item.slug === createdDirect.slug),
  );
  check(
    'place list reports pagination',
    typeof list.body?.data?.total === 'number' && typeof list.body?.data?.hasMore === 'boolean',
  );

  const search = await api(`/places?q=${encodeURIComponent(placeName)}`);
  check(
    'search matches by name',
    search.status === 200 && search.body.data.items.some((item) => item.slug === createdDirect.slug),
    search.text,
  );

  const regexSearch = await api(`/places?q=${encodeURIComponent('[')}`);
  check('search input is escaped safely', regexSearch.status === 200, regexSearch.text);

  const filtered = await api(
    `/places?category=park&mood=peaceful&budget=free&environment=outdoor&city=smokeville`,
  );
  check(
    'category, mood, budget, environment and city filters combine',
    filtered.status === 200 &&
      filtered.body.data.items.some((item) => item.slug === createdDirect.slug),
    filtered.text,
  );

  const emptyFilter = await api('/places?category=beach&mood=productive&city=smokeville');
  check('non-matching filters return an empty list', emptyFilter.body?.data?.items?.length === 0);

  const invalid = await api('/places?category=not-a-category');
  check(
    'unknown category is rejected',
    invalid.status === 400 && Boolean(invalid.body.fields?.category),
    invalid.text,
  );

  const paged = await api('/places?limit=1&page=1');
  check(
    'limit is honoured',
    paged.status === 200 && paged.body.data.items.length === 1 && paged.body.data.limit === 1,
  );

  const detail = await api(`/places/${createdDirect.slug}`);
  check(
    'place detail returns the place',
    detail.status === 200 && detail.body?.data?.place?.name === placeName,
    detail.text,
  );
  check(
    'place detail keeps GeoJSON order [lng, lat]',
    detail.body?.data?.place?.location?.coordinates?.[0] === 75.78 &&
      detail.body?.data?.place?.location?.coordinates?.[1] === 11.25,
    detail.text,
  );

  const missing = await api(`/places/nobody-${suffix}`);
  check('unknown place returns 404', missing.status === 404);

  const badSlug = await api('/places/not%20a%20slug');
  check('malformed slug returns 404, not 500', badSlug.status === 404);
} finally {
  if (communityPlace) {
    for (const photo of communityPlace.photos ?? []) {
      await deleteImage(photo);
    }
    await Place.deleteOne({ _id: communityPlace.id });
    console.log('cleanup: removed community test place and its media');
  }
  if (placeId) {
    await Place.deleteOne({ _id: placeId });
    console.log('cleanup: removed direct test place');
  }
  if (userId) {
    await RefreshToken.deleteMany({ user: userId });
    await User.deleteOne({ _id: userId });
    console.log('cleanup: removed test account');
  }
  server.close();
  await disconnectDatabase();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
