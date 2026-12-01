import assert from 'node:assert/strict';
import test from 'node:test';
import { shortCalendarDate } from './calendar-date.js';

test('visit calendar dates retain their day on either side of the date line', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kolkata']) {
      process.env.TZ = zone;
      for (const value of ['2026-12-01', '2026-12-01T00:00:00.000Z', '2026-12-01T12:00:00.000Z']) {
        assert.match(shortCalendarDate(value, 'en-US'), /^Dec 1(?:, 2026)?$/, `${zone}: ${value}`);
      }
    }
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
});

test('invalid or absent dates do not turn into misleading calendar dates', () => {
  for (const value of [null, undefined, '', 'not a date', '2026-02-30', new Date(NaN)]) assert.equal(shortCalendarDate(value, 'en-US'), '');
});
