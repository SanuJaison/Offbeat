import test from 'node:test';
import assert from 'node:assert/strict';
import { createCollectionSchema, updateCollectionSchema, messageSchema, preferencesSchema, readConversationSchema } from '../src/validators/community.js';
const id = '1234567890abcdef12345678';
test('collections default to private and partial edits preserve omitted fields', () => {
  assert.equal(createCollectionSchema.parse({ title: 'Quiet places' }).visibility, 'private');
  assert.deepEqual(updateCollectionSchema.parse({ title: 'New title' }), { title: 'New title' });
  assert.equal(createCollectionSchema.safeParse({ title: 'Places', owner: id }).success, false);
});
test('messages require content or one attributed reference and a retry identifier', () => {
  const key = { clientMessageId: 'offline-draft-12345' };
  assert.equal(messageSchema.safeParse(key).success, false);
  assert.equal(messageSchema.safeParse({ ...key, content: '  ' }).success, false);
  assert.equal(messageSchema.safeParse({ ...key, sharedPostId: id }).success, true);
  assert.equal(messageSchema.safeParse({ ...key, sharedPostId: id, sharedSpotId: id }).success, false);
  assert.equal(messageSchema.safeParse({ ...key, content: 'hello', sender: id }).success, false);
  assert.equal(messageSchema.safeParse({ ...key, content: 'x'.repeat(3001) }).success, false);
  assert.equal(readConversationSchema.safeParse({ lastReadMessageId: id }).success, true);
});
test('notification preferences accept only explicit category booleans', () => {
  assert.deepEqual(preferencesSchema.parse({ messages: false }), { messages: false });
  for (const input of [{}, { messages: 'false' }, { arbitrary: false }]) assert.equal(preferencesSchema.safeParse(input).success, false);
});
