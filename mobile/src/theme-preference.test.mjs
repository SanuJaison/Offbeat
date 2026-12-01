import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('./theme-preference.js', import.meta.url), 'utf8');
const { createThemePreferenceStore, resolveThemeScheme } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };

test('System tracks changes while explicit White and Black ignore the device scheme', () => {
  assert.equal(resolveThemeScheme('system', 'light'), 'light');
  assert.equal(resolveThemeScheme('system', 'dark'), 'dark');
  assert.equal(resolveThemeScheme('light', 'dark'), 'light');
  assert.equal(resolveThemeScheme('dark', 'light'), 'dark');
  assert.equal(resolveThemeScheme('system', null), 'light');
});

test('missing or corrupt persisted preferences safely follow the system', async () => {
  for (const value of [null, '', 'obsolete', '{broken', { mode: 'dark' }]) {
    const store = createThemePreferenceStore({ read: () => value, write: () => {} });
    const mode = await store.read();
    assert.equal(resolveThemeScheme(mode, 'dark'), 'dark');
    assert.equal(resolveThemeScheme(mode, 'light'), 'light');
  }
});

test('a slow earlier save cannot overwrite the most recent selection', async () => {
  const gate = deferred();
  let saved;
  const calls = [];
  const store = createThemePreferenceStore({
    read: () => saved,
    write: async (value) => { calls.push(value); if (value === 'dark') await gate.promise; saved = value; },
  });
  const first = store.write('dark');
  const last = store.write('light');
  await new Promise(setImmediate);
  assert.deepEqual(calls, ['dark']);
  gate.resolve();
  await Promise.all([first, last]);
  assert.equal(await store.read(), 'light');
});

test('storage failure does not poison subsequent saves or restoration', async () => {
  let saved;
  let fails = true;
  const store = createThemePreferenceStore({
    read: () => saved,
    write: (value) => { if (fails) { fails = false; throw new Error('Storage unavailable'); } saved = value; },
  });
  await assert.rejects(store.write('dark'), /Storage unavailable/);
  await store.write('system');
  assert.equal(await store.read(), 'system');
});
