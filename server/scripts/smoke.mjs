import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import app from '../src/app.js';
import { env, mediaConfigured } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { removeAvatar } from '../src/services/media.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName)) {
  throw new Error('Smoke checks require development and the offbeat_fresh or offbeat_test database.');
}
if (!mediaConfigured) throw new Error('Configure Cloudinary before running the integration smoke check.');

let passed = 0;
let userId;
let server;
let base;
const assets = [];
const suffix = randomBytes(6).toString('hex');
const account = { username: `check_${suffix}`, displayName: 'Integration Check', email: `check_${suffix}@example.com`, password: `Offbeat-${suffix}!` };

function check(name, condition) {
  assert.ok(condition, name);
  passed++;
  console.log(`PASS ${name}`);
}

async function request(path, { method = 'GET', body, token, form, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body || raw) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, {
    method, headers, body: form || raw || (body ? JSON.stringify(body) : undefined),
    signal: AbortSignal.timeout(60000),
  });
  const content = await response.text();
  return { status: response.status, body: content ? JSON.parse(content) : null };
}

function png() {
  const chunk = (name, data) => {
    const content = Buffer.concat([Buffer.from(name), data]);
    let crc = 0xffffffff;
    for (const byte of content) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([length, content, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from([0, 35, 70, 50, 255]))), chunk('IEND', Buffer.alloc(0))]);
}

function imageForm(bytes) {
  const form = new FormData();
  form.append('avatar', new Blob([bytes], { type: 'image/png' }), 'check.png');
  return form;
}

try {
  await connectDatabase();
  await Promise.all([User.init(), Session.init()]);
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  base = `http://127.0.0.1:${server.address().port}/api`;
  const health = await request('/health');
  check('Atlas is connected', health.status === 200 && health.body.data.database === 'connected');
  check('Health does not expose database names or credentials', !JSON.stringify(health.body).includes(env.databaseName));
  const catalog = await request('/catalog');
  check('Catalog serves all categories and moods', catalog.body.data.categories.length === 9 && catalog.body.data.moods.length === 8);
  check('Anonymous profile edit is rejected', (await request('/users/me', { method: 'PATCH', body: { bio: 'no' } })).status === 401);
  const invalid = await request('/auth/register', { method: 'POST', body: { ...account, password: '界'.repeat(25) } });
  check('Password byte limit is enforced by the API', invalid.status === 400 && Boolean(invalid.body.fields.password));
  const signup = await request('/auth/register', { method: 'POST', body: account });
  userId = signup.body?.data?.user?.id;
  check('Registration creates an account in Atlas', signup.status === 201 && Boolean(userId));
  const originalTokens = signup.body.data.tokens;
  const token = originalTokens.accessToken;
  check('Owner response includes email and excludes secrets', signup.body.data.user.email === account.email && !('passwordHash' in signup.body.data.user));
  check('Contribution reputation starts at zero', signup.body.data.user.reputationScore === 0 && signup.body.data.user.rank === 'Newcomer');
  check('Session token is stored hashed', (await Session.findOne({ user: userId })).tokenHash !== originalTokens.refreshToken);
  check('Duplicate account is rejected', (await request('/auth/register', { method: 'POST', body: account })).status === 409);
  check('Incorrect password is rejected', (await request('/auth/login', { method: 'POST', body: { email: account.email, password: 'incorrect' } })).status === 401);
  const login = await request('/auth/login', { method: 'POST', body: { email: account.email, password: account.password } });
  check('Login returns the owner profile', login.status === 200 && login.body.data.user.email === account.email);
  const me = await request('/auth/me', { token });
  check('Protected profile returns the authenticated account', me.body.data.user.id === userId);
  check('A refresh token cannot authorize API calls', (await request('/auth/me', { token: originalTokens.refreshToken })).status === 401);
  const publicProfile = await request(`/users/${account.username}`);
  check('Public profile excludes email and credentials', publicProfile.status === 200 && !('email' in publicProfile.body.data.user) && !('passwordHash' in publicProfile.body.data.user));
  const updated = await request('/users/me', { method: 'PATCH', token, body: { displayName: 'Fresh Explorer', bio: 'Looking for somewhere new.', interests: ['coffee', 'nature'] } });
  check('Profile changes persist in Atlas', updated.status === 200 && (await User.findById(userId)).bio === 'Looking for somewhere new.');
  check('Privilege changes are rejected', (await request('/users/me', { method: 'PATCH', token, body: { reputationScore: 99999 } })).status === 400);
  check('Invalid interests are rejected', (await request('/users/me', { method: 'PATCH', token, body: { interests: ['invented'] } })).status === 400);
  check('Malformed JSON is reported safely', (await request('/users/me', { method: 'PATCH', token, raw: '{broken' })).status === 400);
  const rotations = await Promise.all([1, 2].map(() => request('/auth/refresh', { method: 'POST', body: { refreshToken: originalTokens.refreshToken } })));
  check('Concurrent refresh consumes the token only once', rotations.filter((result) => result.status === 200).length === 1 && rotations.filter((result) => result.status === 401).length === 1);
  const rotated = rotations.find((result) => result.status === 200).body.data.tokens;
  check('Rotation issues a different refresh token', rotated.refreshToken !== originalTokens.refreshToken);
  check('Replayed refresh token is rejected', (await request('/auth/refresh', { method: 'POST', body: { refreshToken: originalTokens.refreshToken } })).status === 401);
  check('Malformed fake image is rejected', (await request('/users/me/avatar', { method: 'POST', token, form: imageForm(Buffer.from('not a photograph')) })).status === 400);
  check('Oversized upload is rejected', (await request('/users/me/avatar', { method: 'POST', token, form: imageForm(Buffer.alloc(6 * 1024 * 1024)) })).status === 413);
  const avatar = await request('/users/me/avatar', { method: 'POST', token, form: imageForm(png()) });
  if (avatar.body?.data?.user?.avatar?.publicId) assets.push(avatar.body.data.user.avatar);
  check('A real image uploads to Cloudinary', avatar.status === 201 && avatar.body.data.user.avatar.url.startsWith('https://res.cloudinary.com/'));
  const replacement = await request('/users/me/avatar', { method: 'POST', token, form: imageForm(png()) });
  if (replacement.body?.data?.user?.avatar?.publicId) assets.push(replacement.body.data.user.avatar);
  check('Avatar replacement stores a distinct asset', replacement.status === 201 && replacement.body.data.user.avatar.publicId !== avatar.body.data.user.avatar.publicId);
  check('The public profile uses the uploaded avatar', (await request(`/users/${account.username}`)).body.data.user.avatar.publicId === replacement.body.data.user.avatar.publicId);
  check('Logout succeeds', (await request('/auth/logout', { method: 'POST', body: { refreshToken: rotated.refreshToken } })).status === 204);
  check('Logged-out refresh token is rejected', (await request('/auth/refresh', { method: 'POST', body: { refreshToken: rotated.refreshToken } })).status === 401);
  check('Logout is idempotent', (await request('/auth/logout', { method: 'POST', body: { refreshToken: rotated.refreshToken } })).status === 204);
  await User.deleteOne({ _id: userId, username: account.username });
  check('Deleted accounts cannot reuse access tokens', (await request('/auth/me', { token })).status === 401);
} catch (error) {
  const safeDetail = error.code === 13 ? 'The Atlas user needs read/write permission for the fresh database.' : `Integration check could not complete (${error.name || 'Error'}${Number.isInteger(error.code) ? `, code ${error.code}` : ''}). Check API and service availability.`;
  console.error(`FAIL ${error.message.startsWith('MongoDB connection failed') ? error.message : error.name === 'AssertionError' ? error.message : safeDetail}`);
  if (error.name === 'TypeError') console.error(error.stack.split('\n').slice(1, 4).join('\n'));
  process.exitCode = 1;
} finally {
  if (userId) {
    await Session.deleteMany({ user: userId });
    await User.deleteOne({ _id: userId, username: account.username });
  }
  for (const asset of assets) {
    await removeAvatar(asset).catch(() => { console.error('Test media cleanup failed; retry the exact test asset cleanup.'); process.exitCode = 1; });
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
  console.log(`${passed} checks passed. Only this run's account, sessions and media were cleaned up.`);
}
