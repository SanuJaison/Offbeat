import assert from 'node:assert/strict';
import test from 'node:test';
import { loadNativeMap, mapCamera, mapSpots, supportsMapProjection } from './native-map.js';

const spot = (longitude, latitude) => ({ coordinates: { longitude, latitude } });

test('Expo Go never evaluates native MapLibre modules; unavailable native builds degrade safely', () => {
  let calls = 0;
  const missingNative = () => { calls++; throw new Error('Native module missing'); };
  assert.equal(loadNativeMap(true, missingNative), null);
  assert.equal(calls, 0);
  assert.equal(loadNativeMap(false, missingNative), null);
  assert.equal(calls, 1);
  const sdk = { Map: 'native-map' };
  assert.equal(loadNativeMap(false, () => sdk), sdk);
});

test('invalid locations do not create invented zero-coordinate map markers', () => {
  const origin = spot(0, 0);
  assert.deepEqual(mapSpots([null, {}, spot(NaN, 2), spot(10, 91), spot(181, 0), spot('10', 1), origin]), [origin]);
  assert.equal(mapCamera([]), null);
});

test('camera fits nearby places across the date line without zooming to the whole world', () => {
  const frame = mapCamera([spot(179.8, 10), spot(-179.8, 10.1)], 360, 330);
  assert.ok(Math.abs(frame.center[0]) > 179.9);
  assert.ok(frame.center[1] >= 10 && frame.center[1] <= 10.1);
  assert.ok(frame.zoom > 7);
  const wider = mapCamera([spot(-120, 10), spot(60, 10)], 360, 330);
  assert.ok(wider.zoom < frame.zoom);
});

test('map framing stays finite at high latitudes and respects available viewport space', () => {
  const points = [spot(20, 83), spot(21, 84)];
  const small = mapCamera(points, 220, 260); const large = mapCamera(points, 640, 640);
  assert.ok(small.zoom < large.zoom);
  for (const value of [...small.center, small.zoom, ...mapCamera([spot(0, 90)], 0, NaN).center]) assert.ok(Number.isFinite(value));
  assert.equal(supportsMapProjection(points), true);
  assert.equal(supportsMapProjection([spot(0, 86)]), false);
  assert.equal(supportsMapProjection([spot(0, -90)]), false);
  assert.equal(mapCamera([spot(-120, 0), spot(0, 0), spot(120, 0)], 320, 330), null);
  assert.equal(mapCamera([spot(0, -84), spot(0, 84)], 320, 330), null);
});
