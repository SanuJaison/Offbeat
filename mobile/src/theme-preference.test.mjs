import assert from 'node:assert/strict';
import test from 'node:test';
import { createThemePreferenceStore, parseThemePreference, resolveThemeScheme } from './theme-preference.js';
import { DEFAULT_ACCENT } from './accent-colors.js';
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
    const { mode, accent } = await store.read();
    assert.equal(resolveThemeScheme(mode, 'dark'), 'dark');
    assert.equal(resolveThemeScheme(mode, 'light'), 'light');
    assert.equal(accent, DEFAULT_ACCENT);
  }
});

test('a slow earlier save cannot overwrite the most recent selection', async () => {
  const gate = deferred();
  let saved;
  const calls = [];
  const store = createThemePreferenceStore({
    read: () => saved,
    write: async (value) => { const { mode } = JSON.parse(value); calls.push(mode); if (mode === 'dark') await gate.promise; saved = value; },
  });
  const first = store.write('dark');
  const last = store.write('light');
  await new Promise(setImmediate);
  assert.deepEqual(calls, ['dark']);
  gate.resolve();
  await Promise.all([first, last]);
  assert.equal((await store.read()).mode, 'light');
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
  assert.equal((await store.read()).mode, 'system');
});

test('legacy mode preferences migrate without losing the mode; custom colors round-trip', async () => {
  for (const mode of ['system', 'dark', 'light']) assert.deepEqual(parseThemePreference(mode), { mode, accent: DEFAULT_ACCENT });
  let saved = 'dark';
  const store = createThemePreferenceStore({ read: () => saved, write: (value) => { saved = value; } });
  await store.update({ accent: '#38bdf8' });
  assert.deepEqual(await store.read(), { mode: 'dark', accent: '#38BDF8' });
  assert.equal(JSON.parse(saved).version, 2);
  await store.update({ mode: 'light' });
  assert.deepEqual(await store.read(), { mode: 'light', accent: '#38BDF8' });
  assert.deepEqual(parseThemePreference('{"version":2,"mode":"dark","accent":"not-a-color"}'), { mode: 'dark', accent: DEFAULT_ACCENT });
});

test('choices queued during a slow restore preserve untouched fields and the latest custom accent', async () => {
  const restore = deferred(); const firstSave = deferred();
  let saved = JSON.stringify({ version: 2, mode: 'light', accent: '#F472B6' });
  let writes = 0;
  const store = createThemePreferenceStore({
    read: async () => { await restore.promise; return saved; },
    write: async (value) => { if (++writes === 1) await firstSave.promise; saved = value; },
  });
  const loading = store.read();
  const modeChange = store.update({ mode: 'dark' });
  const colorChange = store.update({ accent: '#000' });
  restore.resolve();
  assert.deepEqual(await loading, { mode: 'light', accent: '#F472B6' });
  firstSave.resolve();
  assert.deepEqual(await modeChange, { mode: 'dark', accent: '#F472B6' });
  assert.deepEqual(await colorChange, { mode: 'dark', accent: '#000000' });
  assert.deepEqual(await store.read(), { mode: 'dark', accent: '#000000' });
});
