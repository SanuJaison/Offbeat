import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { MediaAsset } from '../src/models/MediaAsset.js';
import { Collection } from '../src/models/Collection.js';
import { Notification } from '../src/models/Notification.js';
import { MediaCleanup } from '../src/models/MediaCleanup.js';
import { protectMutation } from '../src/services/account-lifecycle.js';
import { queueNotification } from '../src/services/notifications.js';
import { transaction } from '../src/services/transaction.js';

if (env.production || !['offbeat_fresh', 'offbeat_test'].includes(env.databaseName)) throw new Error('Use a development fresh/test database.');
const suffix = randomBytes(5).toString('hex'); const users = []; const password = `Offbeat-${suffix}!`; let server; let base; let passed = 0;
function check(label, condition) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function api(path, { method = 'GET', token, body } = {}) { const response = await fetch(`${base}${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) }); const text = await response.text(); return { status: response.status, data: text ? JSON.parse(text) : null }; }
try {
  await connectDatabase(); await Promise.all([User, Session, MediaAsset, Collection, Notification, MediaCleanup].map((model) => model.init()));
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); base = `http://127.0.0.1:${server.address().port}/api`;
  for (const role of ['owner', 'peer']) { const response = await api('/auth/register', { method: 'POST', body: { username: `lc_${role}_${suffix}`, email: `lc_${role}_${suffix}@example.com`, displayName: 'Lifecycle Check', password } }); assert.equal(response.status, 201); users.push(response.data.data); }
  const ownerId = users[0].user.id; const peerId = users[1].user.id; const owner = users[0].tokens.accessToken;
  await User.updateOne({ _id: ownerId }, { $push: { mutationLeases: { id: 'old-process', expiresAt: new Date(0) } } });
  let finish; const finished = new Promise((resolve) => { finish = resolve; });
  const response = { end: finish }; await protectMutation({ method: 'POST', path: '/media/photos', user: { _id: ownerId } }, response);
  const leases = (await User.findById(ownerId).select('+mutationLeases')).mutationLeases;
  check('Real lifecycle acquisition prunes expired leases and holds one active write', leases.length === 1 && leases[0].id !== 'old-process');
  check('Deletion respects a production middleware lease held by an in-flight write', (await api('/users/me', { method: 'DELETE', token: owner, body: { password } })).data.code === 'account_busy');
  response.end(); await finished;
  check('Finishing the write releases its lease before responding', (await User.findById(ownerId).select('+mutationLeases')).mutationLeases.length === 0);
  const collection = (await api('/collections', { method: 'POST', token: owner, body: { title: 'Must survive rollback' } })).data.data.collection;
  // This exact disposable invalid asset forces the deletion transaction to abort
  // before any provider call; no real or legacy asset is ever sent for removal.
  const invalid = await MediaAsset.create({ owner: ownerId, publicId: `test-invalid-${suffix}`, url: 'https://example.invalid/no-asset' });
  const failed = await api('/users/me', { method: 'DELETE', token: owner, body: { password } });
  check('A cleanup failure rolls the whole database deletion back safely', failed.status === 500 && await User.exists({ _id: ownerId }) && await Session.exists({ user: ownerId }) && await Collection.exists({ _id: collection.id }) && (await api('/auth/me', { token: owner })).status === 200);
  await MediaAsset.deleteOne({ _id: invalid._id, owner: ownerId });
  const notification = { recipient: ownerId, sender: peerId, type: 'follow', key: `lifecycle:${suffix}`, referenceType: 'user', referenceId: peerId };
  const [deleted] = await Promise.all([api('/users/me', { method: 'DELETE', token: owner, body: { password } }), transaction((session) => queueNotification(notification, session))]);
  check('Deletion can be retried after rollback without a stranded inactive account', deleted.status === 204 && !(await User.exists({ _id: ownerId })));
  await transaction((session) => queueNotification({ ...notification, key: `after-lifecycle:${suffix}` }, session));
  check('Concurrent or late notifications cannot recreate a deleted recipient’s records', await Notification.countDocuments({ recipient: ownerId }) === 0);
} catch (error) { console.error(`FAIL ${error.name === 'AssertionError' ? error.message : `Lifecycle check failed (${error.name}).`}`); process.exitCode = 1; }
finally {
  const ids = users.map((account) => account.user.id);
  if (ids.length) { await Notification.deleteMany({ $or: [{ sender: { $in: ids } }, { recipient: { $in: ids } }] }); await Collection.deleteMany({ owner: { $in: ids } }); await MediaAsset.deleteMany({ owner: { $in: ids } }); await Session.deleteMany({ user: { $in: ids } }); await User.deleteMany({ _id: { $in: ids } }); }
  if (server) await new Promise((resolve) => server.close(resolve)); await disconnectDatabase(); console.log(`${passed} targeted lifecycle checks passed; exact disposable records cleaned up.`);
}
