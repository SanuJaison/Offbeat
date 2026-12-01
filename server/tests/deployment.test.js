import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// This suite does not connect to Atlas or Cloudinary and never uses real secrets.
process.env.NODE_ENV = 'production';
process.env.TRUST_PROXY_HOPS = '1';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/offbeat_deployment_test';
process.env.MONGODB_DB_NAME = 'offbeat_deployment_test';
process.env.JWT_ACCESS_SECRET = 'deployment-test-access-secret-at-least-32';
process.env.JWT_REFRESH_SECRET = 'deployment-test-refresh-secret-at-least-32';
process.env.CORS_ORIGINS = 'https://offbeat.example';
process.env.EXPO_PUSH_ENABLED = 'false';
process.env.EXPO_PROJECT_ID = '';
const { default: app } = await import('../src/app.js');

test('proxy configuration is bounded and rejects permissive or malformed values', () => {
  for (const value of ['true', '-1', '1.5', '6']) {
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('./src/config/env.js')"], {
      cwd: new URL('..', import.meta.url), env: { ...process.env, TRUST_PROXY_HOPS: value }, encoding: 'utf8',
    });
    assert.notEqual(child.status, 0);
    assert.match(child.stderr, /Invalid TRUST_PROXY_HOPS/);
  }
  const trust = app.get('trust proxy fn');
  assert.equal(trust('127.0.0.1', 0), true);
  assert.equal(trust('198.51.100.7', 1), false);
});

test('proxied clients have separate limits and forged leftmost addresses cannot reset a limit', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const invalidLogin = (forwarded) => fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': forwarded }, body: '{}',
    });
    for (let index = 0; index < 40; index += 1) assert.equal((await invalidLogin(`203.0.113.${index + 1}, 198.51.100.10`)).status, 400);
    assert.equal((await invalidLogin('203.0.113.200, 198.51.100.10')).status, 429);
    assert.equal((await invalidLogin('203.0.113.200, 198.51.100.11')).status, 400);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('health probes remain database-aware without consuming the request budget; browser CORS is exact', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (let index = 0; index < 185; index += 1) {
      const response = await fetch(`${base}/api/health`, { headers: { 'x-forwarded-for': '198.51.100.12' } });
      assert.equal(response.status, 503);
      assert.equal((await response.json()).data.database, 'disconnected');
    }
    const native = await fetch(`${base}/api/catalog`, { headers: { 'x-forwarded-for': '198.51.100.12' } });
    assert.equal(native.status, 200);
    const allowed = await fetch(`${base}/api/catalog`, { headers: { origin: 'https://offbeat.example' } });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://offbeat.example');
    assert.equal((await fetch(`${base}/api/catalog`, { headers: { origin: 'https://offbeat.example.attacker.test' } })).status, 403);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
