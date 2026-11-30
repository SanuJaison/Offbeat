import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Place } from '../src/models/Place.js';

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

async function api(path) {
  const res = await fetch(`${base}${path}`);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, body: json, text };
}

const suffix = Date.now().toString(36).slice(-6);
const slug = `smoke-park-${suffix}`;
const name = `Smoke Park ${suffix}`;

let placeId = null;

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

  const created = await Place.create({
    name,
    slug,
    nameKey: name.toLowerCase(),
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
  placeId = created.id;

  const list = await api('/places?limit=50');
  check('place list returns 200', list.status === 200, list.text);
  check('place list includes the test place', list.body?.data?.items?.some((item) => item.slug === slug));
  check(
    'place list reports pagination',
    typeof list.body?.data?.total === 'number' && typeof list.body?.data?.hasMore === 'boolean',
  );

  const search = await api(`/places?q=${encodeURIComponent(name)}`);
  check(
    'search matches by name',
    search.status === 200 && search.body.data.items.some((item) => item.slug === slug),
    search.text,
  );

  const regexSearch = await api(`/places?q=${encodeURIComponent('[')}`);
  check('search input is escaped safely', regexSearch.status === 200, regexSearch.text);

  const filtered = await api(
    `/places?category=park&mood=peaceful&budget=free&environment=outdoor&city=smokeville`,
  );
  check(
    'category, mood, budget, environment and city filters combine',
    filtered.status === 200 && filtered.body.data.items.some((item) => item.slug === slug),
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

  const detail = await api(`/places/${slug}`);
  check(
    'place detail returns the place',
    detail.status === 200 && detail.body?.data?.place?.name === name,
    detail.text,
  );
  check(
    'place detail keeps GeoJSON order [lng, lat]',
    detail.body?.data?.place?.location?.coordinates?.[0] === 75.78 &&
      detail.body?.data?.place?.location?.coordinates?.[1] === 11.25,
    detail.text,
  );
  check('place detail has an id and no _id', Boolean(detail.body?.data?.place?.id) && !('_id' in detail.body.data.place));

  const missing = await api(`/places/nobody-${suffix}`);
  check('unknown place returns 404', missing.status === 404);

  const badSlug = await api('/places/not%20a%20slug');
  check('malformed slug returns 404, not 500', badSlug.status === 404);
} finally {
  if (placeId) {
    await Place.deleteOne({ _id: placeId });
    console.log('cleanup: removed test place');
  }
  server.close();
  await disconnectDatabase();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
