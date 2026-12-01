import test from 'node:test';
import assert from 'node:assert/strict';
import { registerForPush, withPushTimeout } from './push-registration.js';

function adapter(overrides = {}) {
  return { isCurrent: () => true, getStatus: async () => ({ available: true }), prepare: async () => {}, permission: async () => ({ granted: false, canAskAgain: true }), requestPermission: async () => ({ granted: true, canAskAgain: true }), getToken: async () => 'ExpoPushToken[test]', register: async () => ({ enabled: true }), ...overrides };
}
test('explicit enable obtains permission before a token and never registers without access', async () => {
  let tokenCalls = 0;
  await assert.rejects(registerForPush(adapter({ requestPermission: async () => ({ granted: false, canAskAgain: false }), getToken: async () => { tokenCalls++; } })), { code: 'push_permission' });
  assert.equal(tokenCalls, 0);
  assert.equal((await registerForPush(adapter())).enabled, true);
});
test('logout while the permission dialog is open cannot register for another account', async () => {
  let current = true; let registered = 0; let complete;
  const permission = new Promise((resolve) => { complete = resolve; });
  const pending = registerForPush(adapter({ isCurrent: () => current, requestPermission: () => permission, register: async () => { registered++; } }));
  await new Promise((resolve) => setImmediate(resolve));
  current = false; complete({ granted: true, canAskAgain: true });
  await assert.rejects(pending, { code: 'session_changed' });
  assert.equal(registered, 0);
});
test('a token refresh never prompts for permission or revives an unsupported registration', async () => {
  let prompted = 0; let tokens = 0;
  await assert.rejects(registerForPush(adapter({ prompt: false, requestPermission: async () => { prompted++; }, getToken: async () => { tokens++; } })), { code: 'push_permission' });
  await assert.rejects(registerForPush(adapter({ getStatus: async () => ({ available: false }) })), { code: 'push_not_configured' });
  assert.equal(prompted, 0); assert.equal(tokens, 0);
});
test('account replacement while obtaining a token prevents its registration', async () => {
  let current = true; let registered = 0;
  await assert.rejects(registerForPush(adapter({ isCurrent: () => current, getToken: async () => { current = false; return 'old-token'; }, register: async () => { registered++; } })), { code: 'session_changed' });
  assert.equal(registered, 0);
});
test('an unresponsive push service can be retried without accepting its late token', async () => {
  let registered = 0; let finish;
  const delayed = new Promise((resolve) => { finish = resolve; });
  await assert.rejects(registerForPush(adapter({ getToken: () => withPushTimeout(() => delayed, 5), register: async () => { registered++; } })), /took too long/);
  finish('late-token');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(registered, 0);
});
