import test from 'node:test';
import assert from 'node:assert/strict';
import { registerPushSchema, revokePushSchema } from '../src/validators/push.js';
import { privacyPayload } from '../src/services/push-delivery.js';
const input = { expoPushToken: 'ExpoPushToken[1234567890abcdefghij]', platform: 'android', projectId: '11111111-1111-4111-8111-111111111111' };
test('push registration validates project, native platform and exact body fields', () => {
  assert.equal(registerPushSchema.safeParse(input).success, true);
  for (const changes of [{ platform: 'web' }, { projectId: 'not-a-project' }, { expoPushToken: 'https://example.com' }, { userId: 'someone-else' }]) assert.equal(registerPushSchema.safeParse({ ...input, ...changes }).success, false);
  assert.deepEqual(revokePushSchema.parse({}), {});
});
test('push payload uses generic text and only allowlisted routing identifiers', () => {
  const payload = privacyPayload({ notification: 'n', recipient: 'u', expiresAt: new Date(Date.now() + 86400000) }, { device: { token: input.expoPushToken }, notification: { body: 'private chat text', sender: 'secret sender' }, reference: { type: 'conversation', id: 'c' } });
  assert.deepEqual(payload.data, { notificationId: 'n', recipientId: 'u', reference: { type: 'conversation', id: 'c' } });
  assert.equal(payload.channelId, 'offbeat-activity'); assert.ok(payload.ttl <= 3600);
  assert.equal(JSON.stringify(payload).includes('private chat text'), false); assert.equal(JSON.stringify(payload).includes('secret sender'), false);
});
