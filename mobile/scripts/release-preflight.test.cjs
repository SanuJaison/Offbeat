const test = require('node:test');
const assert = require('node:assert/strict');
const { assess, publicHttpsApi } = require('./release-preflight.cjs');

const projectId = 'e1b4df50-79cf-4da0-ab01-eac43178df19';
const validApi = 'https://offbeat-api.onrender.com/api';
const config = { android: { package: 'com.offbeat.app' }, plugins: ['@maplibre/maplibre-react-native'], extra: { eas: { projectId }, maps: { provider: 'openfreemap' } } };
const run = (overrides = {}) => assess({ env: { EXPO_PUBLIC_API_URL: validApi }, config, profile: 'preview', platform: 'android', ...overrides });
const failures = (checks) => checks.filter((check) => check.level === 'FAIL');

test('preview APKs reject local, insecure, placeholder, or credential-bearing APIs', () => {
  for (const api of [undefined, 'http://offbeat-api.onrender.com/api', 'https://192.168.1.17/api', 'https://localhost/api', 'https://example.com/api', 'https://name:secret@offbeat-api.onrender.com/api', 'https://offbeat-api.onrender.com/api?token=secret']) {
    assert.equal(publicHttpsApi(api), false);
    assert.ok(failures(run({ env: { EXPO_PUBLIC_API_URL: api } })).some((check) => check.message.includes('EXPO_PUBLIC_API_URL')));
  }
});
test('preview APKs require an actual-format linked Expo project', () => {
  for (const id of [undefined, 'your-project-id', '00000000-0000-0000-0000-000000000000']) assert.ok(failures(run({ config: { ...config, extra: { ...config.extra, eas: { projectId: id } } } })).some((check) => check.message.includes('EAS_PROJECT_ID')));
  assert.equal(failures(run()).length, 0);
});
test('native builds require the MapLibre plugin and provider instead of a paid map key', () => {
  assert.equal(failures(run()).length, 0);
  for (const profile of ['preview', 'production']) {
    assert.ok(failures(run({ profile, config: { ...config, plugins: [] } })).some((check) => check.message.includes('MapLibre')));
    assert.ok(failures(run({ profile, config: { ...config, extra: { eas: { projectId } } } })).some((check) => check.message.includes('MapLibre')));
  }
});
test('production maps work without credentials and development still permits a local API', () => {
  const resolved = require('../app.config.js')({ config: { android: config.android, extra: { eas: { projectId } } } });
  assert.equal(failures(run({ profile: 'production', config: resolved })).length, 0);
  assert.equal(failures(run({ profile: 'development', env: { EXPO_PUBLIC_API_URL: 'http://192.168.1.17:4000/api' }, config: { android: config.android } })).length, 0);
});
test('explicit push readiness rejects missing or private service-account Firebase files', () => {
  assert.ok(failures(run({ push: true })).some((check) => check.message.includes('GOOGLE_SERVICES_JSON')));
  assert.ok(failures(run({ push: true, config: { ...config, android: { ...config.android, googleServicesFile: 'private.json' } }, exists: () => true, read: () => JSON.stringify({ type: 'service_account', private_key: 'test-only-value' }) })).some((check) => check.message.includes('GOOGLE_SERVICES_JSON')));
});
