import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteAccountSchema } from '../src/validation.js';
import { managedAsset } from '../src/services/media-cleanup.js';
test('account deletion requires a password and cannot choose a different account', () => {
  assert.deepEqual(deleteAccountSchema.parse({ password: 'the current password' }), { password: 'the current password' });
  for (const input of [{}, { password: '' }, { password: 'valid', userId: '1234567890abcdef12345678' }]) assert.equal(deleteAccountSchema.safeParse(input).success, false);
});
test('queued removal accepts only server-owned fresh upload identifiers', () => {
  assert.equal(managedAsset('offbeat/fresh/photos/1234567890abcdef12345678-a4195cf2-1111-2222-3333-0123456789ab'), true);
  assert.equal(managedAsset('offbeat/fresh/avatars/1234567890abcdef12345678-a4195cf2-1111-2222-3333-0123456789ab'), true);
  for (const id of ['legacy/avatar', 'offbeat/fresh/photos/another-project', 'offbeat/fresh/photos/../../avatar', null]) assert.equal(managedAsset(id), false);
});
