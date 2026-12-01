import test from 'node:test';
import assert from 'node:assert/strict';
import { visitSchema, checkInSchema } from '../src/validators/visits.js';
import { evaluateCheckIn, serializeVisit } from '../src/services/visits.js';
import { summarizeReputation } from '../src/services/reputation.js';

const now = Date.parse('2026-12-01T19:30:00.000Z');
const fix = { latitude: 11.2588, longitude: 75.78, accuracy: 10, timestamp: now };
test('check-in requires fresh, precise, nearby foreground evidence', () => {
  assert.equal(evaluateCheckIn(fix, [75.78, 11.2588], now).distanceBucket, 'within-50m');
  for (const changes of [{ timestamp: now - 121000 }, { timestamp: now + 16000 }, { accuracy: 101 }, { latitude: 12 }]) assert.throws(() => evaluateCheckIn({ ...fix, ...changes }, [75.78, 11.2588], now));
  assert.equal(evaluateCheckIn(fix, [75.78, 11.2588], now).visitedAt.toISOString().slice(0, 10), '2026-12-01');
});
test('visit API cannot accept claimed verification or arbitrary points', () => {
  const base = { spotId: '1234567890abcdef12345678' };
  assert.equal(visitSchema.safeParse(base).success, true);
  for (const changes of [{ verificationStatus: 'location-confirmed' }, { points: 999 }, { latitude: 11 }]) assert.equal(visitSchema.safeParse({ ...base, ...changes }).success, false);
  assert.equal(checkInSchema.safeParse({ ...base, ...fix, accuracy: -1 }).success, false);
});
test('visit serializer excludes exact evidence and historical coordinates', () => {
  const result = serializeVisit({ _id: 'visit', spot: { _id: 'spot', name: 'A place', address: 'Public address', photos: [], location: { coordinates: [75, 11] } }, day: '2026-12-01', visitedAt: new Date(now), verificationStatus: 'location-confirmed', verificationMethod: 'foreground-location', distanceBucket: 'within-50m', latitude: 11, longitude: 75, accuracy: 10, timestamp: now });
  for (const field of ['latitude', 'longitude', 'accuracy', 'timestamp', 'distanceBucket']) assert.equal(field in result, false);
  assert.equal('coordinates' in result.spot, false);
});
test('reputation sums active events only and badges require distinct places', () => {
  const events = [1, 2, 3].map(() => ({ active: true, kind: 'spot', points: 10, spot: 'same', category: 'nature' }));
  events.push({ active: false, kind: 'spot', points: 1000, spot: 'removed', category: 'nature' });
  const summary = summarizeReputation(events);
  assert.equal(summary.score, 30); assert.equal(summary.rank, 'Contributor'); assert.deepEqual(summary.badges, []);
  events[1].spot = 'second'; events[2].spot = 'third';
  assert.deepEqual(summarizeReputation(events).badges, ['hidden-gem-hunter', 'nature-lover']);
});
