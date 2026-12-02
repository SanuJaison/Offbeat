import test from 'node:test';
import assert from 'node:assert/strict';
import { spotSchema, spotUpdateSchema, spotQuerySchema, mapQuerySchema } from '../src/validators/spots.js';
import { normalizeSpotName, distanceMeters } from '../src/services/spots.js';
import { mapPlaceFilter } from '../src/services/discovery-filter.js';
import { MediaAsset, serializeMedia } from '../src/models/MediaAsset.js';

const input = { name: 'The little café', description: 'A quiet café for reading and good coffee.', category: 'food-drinks', address: 'Beach Road, Kozhikode', latitude: 11.2588, longitude: 75.78, mediaIds: ['1234567890abcdef12345678'] };

test('post-backed maps bound queries, escape search and support date-line viewports', () => {
  for (const value of [{ west: '1' }, { west: '-10', east: '10', south: '20', north: '10' }, { limit: '51' }, { q: { $ne: '' } }, { cursor: 'anything' }]) assert.equal(mapQuerySchema.safeParse(value).success, false);
  const query = mapQuerySchema.parse({ q: 'garden.*', west: '170', east: '-170', south: '-20', north: '20', moods: 'peaceful' });
  const filter = mapPlaceFilter(query);
  assert.deepEqual(filter.$and[0].$or, [{ 'location.coordinates.0': { $gte: 170 } }, { 'location.coordinates.0': { $lte: -170 } }]);
  assert.equal(filter.$or[0].name.$regex, 'garden\\.\\*');
  assert.deepEqual(filter.moods, { $all: ['peaceful'] });
  assert.equal(query.limit, 30);
});

test('optional media attribution is bounded, safe to link and explicitly serialized', () => {
  const fields = { owner: input.mediaIds[0], url: 'https://example.com/photo.jpg', publicId: 'test/photo' };
  const credit = { author: 'Photographer', title: 'Garden', sourceUrl: 'https://example.com/source', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };
  const asset = new MediaAsset({ ...fields, credit });
  assert.equal(asset.validateSync(), undefined);
  assert.deepEqual(serializeMedia(asset).credit, credit);
  assert.equal('credit' in serializeMedia(new MediaAsset(fields)), false);
  assert.ok(new MediaAsset({ ...fields, credit: { ...credit, sourceUrl: 'javascript:alert(1)' } }).validateSync());
  assert.ok(new MediaAsset({ ...fields, credit: { ...credit, author: 'a'.repeat(161) } }).validateSync());
});

test('spot creation requires valid coordinates, one owned media reference and catalog choices', () => {
  for (const changes of [{ latitude: 95 }, { longitude: -181 }, { mediaIds: [] }, { category: 'invented' }, { name: '!!!' }, { mediaIds: ['https://example.com/photo.jpg'] }]) {
    assert.equal(spotSchema.safeParse({ ...input, ...changes }).success, false);
  }
  const valid = spotSchema.parse(input);
  assert.equal(valid.priceRange, 'budget');
  assert.equal(valid.setting, 'both');
});

test('PATCH does not apply creation defaults or silently reset omitted fields', () => {
  assert.deepEqual(spotUpdateSchema.parse({ name: 'A new name' }), { name: 'A new name' });
  assert.deepEqual(spotUpdateSchema.parse({ tips: 'Visit early.' }), { tips: 'Visit early.' });
  assert.equal(spotUpdateSchema.safeParse({}).success, false);
  assert.equal(spotUpdateSchema.safeParse({ latitude: 11 }).success, false);
  assert.equal(spotUpdateSchema.safeParse({ createdBy: '1234567890abcdef12345678' }).success, false);
});

test('canonical normalization and distance handle punctuation, accents and longitude wrap', () => {
  assert.equal(normalizeSpotName('  The Little CAFÉ! '), normalizeSpotName('the little cafe'));
  assert.equal(distanceMeters([75.78, 11.2588], [75.78, 11.2588]), 0);
  assert.ok(distanceMeters([179.9999, 0], [-179.9999, 0]) < 30);
  assert.ok(distanceMeters([75.78, 11.2588], [75.7801, 11.2588]) < 20);
});

test('search rejects NoSQL-shaped values, malformed geo pairs and unbounded limits', () => {
  for (const query of [{ q: { $ne: null } }, { lat: '11' }, { radiusKm: '20' }, { lat: '91', lng: '75' }, { limit: '500' }, { moods: 'invented' }, { q: ['one', 'two'] }]) {
    assert.equal(spotQuerySchema.safeParse(query).success, false);
  }
  const query = spotQuerySchema.parse({ lat: '11.2588', lng: '75.78', radiusKm: '10', moods: 'peaceful,solo', limit: '12' });
  assert.equal(query.limit, 12);
  assert.deepEqual(query.moods, ['peaceful', 'solo']);
});
