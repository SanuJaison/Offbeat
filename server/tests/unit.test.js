import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema, profileSchema } from '../src/validation.js';
import { serializeUser } from '../src/models/User.js';
import { validateImage } from '../src/services/media.js';

const account = { username: 'walker', displayName: 'A Walker', email: 'walker@example.com', password: 'long-enough-password' };

test('bcrypt input is limited by UTF-8 bytes, including multibyte passwords', () => {
  assert.equal(registerSchema.safeParse({ ...account, password: '界'.repeat(25) }).success, false);
  assert.equal(registerSchema.safeParse({ ...account, password: '界'.repeat(24) }).success, true);
});

test('registration rejects privileges and normalizes identifiers', () => {
  assert.equal(registerSchema.safeParse({ ...account, rank: 'Trusted Guide' }).success, false);
  const result = registerSchema.parse({ ...account, username: ' Walker ', email: ' WALKER@EXAMPLE.COM ' });
  assert.equal(result.username, 'walker');
  assert.equal(result.email, 'walker@example.com');
});

test('profile updates cannot alter ownership, trust or unknown interests', () => {
  for (const body of [{ reputationScore: 100 }, { email: 'someone@example.com' }, { user: 'someone' }, { interests: ['invalid'] }, {}]) {
    assert.equal(profileSchema.safeParse(body).success, false);
  }
  assert.deepEqual(profileSchema.parse({ interests: ['coffee', 'coffee', 'nature'] }).interests, ['coffee', 'nature']);
});

test('public serializer excludes email, hashes, and unknown private fields', () => {
  const record = { _id: 'abc', username: 'walker', email: 'private@example.com', passwordHash: 'secret', internalNotes: 'private', avatar: null, counts: { posts: 3, experiences: 1, saved: 7 } };
  const user = serializeUser(record);
  assert.equal('email' in user, false);
  assert.equal('passwordHash' in user, false);
  assert.equal('internalNotes' in user, false);
  assert.equal('saved' in user.counts, false);
  assert.equal(serializeUser(record, { owner: true }).counts.saved, 7);
  assert.equal(serializeUser(record, { owner: true }).email, record.email);
});

test('image bytes must match a supported format', () => {
  assert.throws(() => validateImage(Buffer.from('<svg onload="alert(1)"></svg>')));
  assert.throws(() => validateImage(Buffer.from('not a real photograph')));
  assert.throws(() => validateImage(Buffer.alloc(6 * 1024 * 1024)));
});
