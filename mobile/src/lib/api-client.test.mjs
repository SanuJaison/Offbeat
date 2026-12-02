import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// The app uses Metro ES modules; loading this pure transport as a data URL lets
// Node test it without changing the Expo package's module configuration.
const source = await readFile(new URL('./api-client.js', import.meta.url), 'utf8');
const { createApiClient } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const ok = (data) => json({ success: true, data });
const unauthorized = () => json({ success: false, message: 'Expired' }, 401);
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

test('concurrent expired requests share one refresh and replay with the new token', async () => {
  let refreshCount = 0;
  const gate = deferred();
  const client = createApiClient({
    baseUrl: 'http://test/api',
    fetchImpl: async (_url, options) => options.headers.Authorization === 'Bearer fresh' ? ok({ user: 'me' }) : unauthorized(),
  });
  client.setAccessToken('old');
  client.setRefreshHandler(async () => { refreshCount++; await gate.promise; return 'fresh'; });
  const first = client.request('/me');
  const second = client.request('/profile');
  await new Promise(setImmediate);
  gate.resolve();
  assert.deepEqual(await Promise.all([first, second]), [{ user: 'me' }, { user: 'me' }]);
  assert.equal(refreshCount, 1);
});

test('a late expired response reuses a refresh already completed by another request', async () => {
  let refreshCount = 0;
  const late = deferred();
  const client = createApiClient({
    baseUrl: 'http://test/api',
    fetchImpl: async (url, options) => {
      if (options.headers.Authorization === 'Bearer fresh') return ok({ ready: true });
      if (url.endsWith('/late')) await late.promise;
      return unauthorized();
    },
  });
  client.setAccessToken('old');
  client.setRefreshHandler(async () => { refreshCount++; return 'fresh'; });
  const oldRequest = client.request('/late');
  await client.request('/fast');
  late.resolve();
  await oldRequest;
  assert.equal(refreshCount, 1);
});

test('logout prevents an in-flight protected response from updating the next session', async () => {
  const gate = deferred();
  const client = createApiClient({ baseUrl: 'http://test/api', fetchImpl: async () => { await gate.promise; return ok({ private: true }); } });
  client.setAccessToken('old');
  const pending = client.request('/me');
  client.invalidateSession();
  gate.resolve();
  await assert.rejects(pending, { code: 'session_changed' });
});

test('logout during refresh cannot restore the old access token', async () => {
  const gate = deferred();
  let calls = 0;
  const client = createApiClient({ baseUrl: 'http://test/api', fetchImpl: async () => { calls++; return unauthorized(); } });
  client.setAccessToken('old');
  client.setRefreshHandler(async () => { await gate.promise; return 'fresh'; });
  const pending = client.request('/me');
  await new Promise(setImmediate);
  client.invalidateSession();
  gate.resolve();
  await assert.rejects(pending, { code: 'session_changed' });
  assert.equal(calls, 1);
});

test('field errors and network failures retain useful error details', async () => {
  const invalid = createApiClient({ baseUrl: 'http://test/api', fetchImpl: async () => json({ success: false, message: 'Check your email.', code: 'validation', fields: { email: 'Enter an email.' } }, 422) });
  await assert.rejects(invalid.request('/register', { auth: false }), { status: 422, fields: { email: 'Enter an email.' } });
  const offline = createApiClient({ baseUrl: 'http://test/api', fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  await assert.rejects(offline.request('/me'), { status: 0, code: 'network_error' });
});

test('long uploads keep their timeout when replayed after authentication refresh', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const calls = [];
  const client = createApiClient({ baseUrl: 'http://test/api', timeout: 5, fetchImpl: (_url, options) => new Promise((resolve, reject) => {
    calls.push({ resolve, signal: options.signal });
    options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }) });
  client.setAccessToken('old');
  client.setRefreshHandler(async () => 'fresh');
  const pending = client.request('/media/photos', { method: 'POST', timeoutMs: 1000 });
  t.mock.timers.tick(10);
  assert.equal(calls[0].signal.aborted, false);
  calls[0].resolve(unauthorized());
  await new Promise(setImmediate);
  assert.equal(calls.length, 2);
  t.mock.timers.tick(10);
  assert.equal(calls[1].signal.aborted, false);
  calls[1].resolve(ok({ media: [] }));
  assert.deepEqual(await pending, { media: [] });
});

test('token subscribers see refresh and logout, but never revive an invalidated session', async () => {
  const changes = [];
  const gate = deferred();
  const client = createApiClient({ baseUrl: 'http://test/api', fetchImpl: async () => unauthorized() });
  const unsubscribe = client.subscribeToken((token) => changes.push(token));
  client.setAccessToken('old'); client.setAccessToken('old');
  client.setRefreshHandler(async () => { await gate.promise; return 'too-late'; });
  const pending = client.request('/me');
  await new Promise(setImmediate);
  client.invalidateSession(); gate.resolve();
  await assert.rejects(pending, { code: 'session_changed' });
  assert.equal(client.getAccessToken(), null);
  assert.deepEqual(changes, ['old', null]);
  unsubscribe(); client.setAccessToken('new');
  assert.deepEqual(changes, ['old', null]);
});

test('a wrong reauthentication password does not trigger session refresh', async () => {
  let refreshes = 0;
  const client = createApiClient({ baseUrl: 'http://test/api', fetchImpl: async () => json({ success: false, code: 'invalid_credentials', message: 'Check your password.' }, 401) });
  client.setAccessToken('valid'); client.setRefreshHandler(async () => { refreshes++; return 'new'; });
  await assert.rejects(client.request('/users/me', { method: 'DELETE', body: { password: 'wrong' } }), { code: 'invalid_credentials' });
  assert.equal(refreshes, 0); assert.equal(client.getAccessToken(), 'valid');
});
import { resolveApiUrl } from './api-url.js';

test('local web previews preserve the configured API port and path', () => {
  const web = { platform: 'web', location: { hostname: '127.0.0.1', protocol: 'http:' } };
  assert.equal(resolveApiUrl('http://127.0.0.1:4100/api', web), 'http://127.0.0.1:4100/api');
  assert.equal(resolveApiUrl('http://192.168.1.17:4200/custom-api/', web), 'http://127.0.0.1:4200/custom-api');
  assert.equal(resolveApiUrl(undefined, web), 'http://127.0.0.1:4000/api');
  assert.equal(resolveApiUrl('https://offbeat-api-gqgt.onrender.com/api', web), 'https://offbeat-api-gqgt.onrender.com/api');
  assert.equal(resolveApiUrl('http://192.168.1.17:4200/api', { platform: 'android' }), 'http://192.168.1.17:4200/api');
});
