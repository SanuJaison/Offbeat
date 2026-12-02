import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import test from 'node:test';
import express from 'express';
import locationRoutes from '../src/routes/locations.js';
import { errorHandler } from '../src/middleware/errors.js';
import { createLocationIndex, parseLocationQuery, queryLocationIndex, searchLocations } from '../src/services/location-search.js';

const index = createLocationIndex([
  [1, 'Paris', 'Paris', 'París,巴黎', 48.85, 2.35, 'France', 'Île-de-France', 2000000, 'FR'],
  [2, 'Paris', 'Paris', '', 33.66, -95.55, 'United States', 'Texas', 25000, 'US'],
  [3, 'Parisville', 'Parisville', '', 46.5, -72, 'Canada', 'Quebec', 10000000, 'CA'],
  [4, 'New York City', 'New York City', 'New York,NYC,纽约', 40.71, -74, 'United States', 'New York', 8000000, 'US'],
  [5, 'Jakarta', 'Jakarta', 'New York of Asia', -6.21, 106.85, 'Indonesia', 'Jakarta', 10000000, 'ID'],
  [6, 'Buffalo', 'Buffalo', '', 42.89, -78.88, 'United States', 'New York', 300000, 'US'],
  [7, 'São Paulo', 'Sao Paulo', '圣保罗', -23.55, -46.64, 'Brazil', 'São Paulo', 12000000, 'BR'],
  [8, 'Tokyo', 'Tokyo', '東京', 35.69, 139.69, 'Japan', 'Tokyo', 13000000, 'JP'],
]);

test('location queries are bounded scalar text and limits, with no regex execution', () => {
  for (const q of [undefined, null, 42, ['Paris'], { $ne: '' }, 'a', ' '.repeat(30), 'x'.repeat(101), '.*', '(a+)+$', 'a '.repeat(20)]) assert.throws(() => parseLocationQuery({ q }), { code: 'invalid_query' });
  for (const limit of [0, 9, -1, 1.5, '2.0', '1e1', true, [], {}, ['2']]) assert.throws(() => parseLocationQuery({ q: 'Paris', limit }), { code: 'invalid_query' });
  assert.deepEqual(parseLocationQuery({ q: '  PARIS, France  ', limit: '3' }), { query: 'paris france', terms: ['paris', 'france'], limit: 3 });
  assert.deepEqual(queryLocationIndex(index, { q: 'notarealplace[.*' }).locations, []);
});

test('exact names, aliases, region/country qualifiers and prefix relevance have deterministic ordering', () => {
  assert.deepEqual(queryLocationIndex(index, { q: 'Paris' }).locations.map(({ id }) => id), ['geonames:1', 'geonames:2', 'geonames:3']);
  assert.deepEqual(queryLocationIndex(index, { q: 'Paris France' }).locations.map(({ id }) => id), ['geonames:1']);
  assert.deepEqual(queryLocationIndex(index, { q: 'Île de France' }).locations.map(({ id }) => id), ['geonames:1']);
  assert.deepEqual(queryLocationIndex(index, { q: 'New York' }).locations.map(({ id }) => id), ['geonames:4', 'geonames:6', 'geonames:5']);
  assert.equal(queryLocationIndex(index, { q: 'United States', limit: 1 }).locations[0].id, 'geonames:4');
  assert.equal(queryLocationIndex(index, { q: 'NYC' }).locations[0].id, 'geonames:4');
});

test('accent-insensitive and non-Latin searches preserve original display names and coordinates', () => {
  const brazil = queryLocationIndex(index, { q: 'Sao Paulo' }).locations[0];
  assert.equal(brazil.name, 'São Paulo');
  assert.deepEqual(brazil.coordinates, { latitude: -23.55, longitude: -46.64 });
  assert.equal(queryLocationIndex(index, { q: '東京' }).locations[0].name, 'Tokyo');
  assert.equal(queryLocationIndex(index, { q: '巴黎' }).locations[0].name, 'Paris');
});

test('invalid dataset records cannot become arbitrary or invented map coordinates', () => {
  const valid = [1, 'Origin', 'Origin', '', 0, 0, 'Country', '', 0, 'XX'];
  assert.equal(createLocationIndex([valid]).length, 1);
  for (const [field, value] of [[0, -1], [1, {}], [3, 'x'.repeat(32769)], [4, NaN], [4, 91], [5, 181], [8, -1]]) {
    const invalid = [...valid]; invalid[field] = value;
    assert.throws(() => createLocationIndex([invalid]), /Invalid geographic/);
  }
  assert.throws(() => createLocationIndex(Array(50001)), /size/);
});

test('the shipped city snapshot is bounded and matches its provenance hash', async () => {
  const dataUrl = new URL('../data/geonames-cities15000.json.gz', import.meta.url);
  const provenance = JSON.parse(await readFile(new URL('../data/geonames-provenance.json', import.meta.url), 'utf8'));
  assert.ok((await stat(dataUrl)).size < 5 * 1024 * 1024);
  assert.ok(provenance.records > 20000 && provenance.records <= 50000);
  assert.ok(provenance.jsonBytes < 24 * 1024 * 1024);
  assert.equal(createHash('sha256').update(await readFile(dataUrl)).digest('hex'), provenance.gzipSha256);
  assert.equal(provenance.licenseUrl, 'https://creativecommons.org/licenses/by/4.0/');
});

test('real city lookup works without posts, MongoDB, GPS or an external geocoding request', async (t) => {
  let externalCalls = 0;
  t.mock.method(globalThis, 'fetch', () => { externalCalls++; throw new Error('External geocoding must not run'); });
  const kochi = await searchLocations({ q: 'Kochi', limit: 2 });
  assert.equal(kochi.locations[0].label, 'Kochi, Kerala, India');
  assert.ok(kochi.locations[0].coordinates.latitude > 9 && kochi.locations[0].coordinates.latitude < 11);
  assert.equal((await searchLocations({ q: 'Trivandrum' })).locations[0].name, 'Thiruvananthapuram');
  assert.equal((await searchLocations({ q: '東京' })).locations[0].name, 'Tokyo');
  assert.equal(kochi.attribution.label, 'GeoNames');
  assert.equal(externalCalls, 0);
});

test('the public endpoint returns the standard envelope, credits and strict invalid-query responses', async () => {
  const app = express(); app.use('/api', locationRoutes); app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/locations/search`;
  try {
    const response = await fetch(`${base}?q=Kochi&limit=2`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'public, max-age=300');
    const body = await response.json();
    assert.equal(body.success, true); assert.equal(body.data.locations.length, 2);
    assert.equal(body.data.attribution.licenseUrl, 'https://creativecommons.org/licenses/by/4.0/');
    for (const query of ['', '?q=a', '?q=Paris&limit=9', '?q=Paris&q=London']) {
      const invalid = await fetch(`${base}${query}`);
      assert.equal(invalid.status, 400);
      assert.equal((await invalid.json()).code, 'invalid_query');
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
