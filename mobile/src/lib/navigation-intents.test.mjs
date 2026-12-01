import test from 'node:test';
import assert from 'node:assert/strict';
import { createIntentQueue, destinationForNotification, notificationIntent, parseAppLink, safeDestination } from './navigation-intents.js';
const id = '0123456789abcdef01234567'; const other = 'aaaaaaaaaaaaaaaaaaaaaaaa';

test('shared links permit known existing content routes only, on the app or owned hosts', () => {
  const options = { webOrigin: 'https://offbeat.example', expoUrl: 'exp://192.168.1.2:8081/' };
  assert.equal(parseAppLink(`offbeat://post/${id}`, options).path, `/post/${id}`);
  assert.equal(parseAppLink(`offbeat:///spot/${id}`, options).path, `/spot/${id}`);
  assert.equal(parseAppLink(`exp://192.168.1.2:8081/--/post/${id}`, options).path, `/post/${id}`);
  assert.equal(parseAppLink(`https://offbeat.example/collection/${id}`, options).requiresAuth, false);
  for (const url of [`https://other.example/post/${id}`, `exp://other:8081/--/post/${id}`, 'offbeat://post/compose', `offbeat://post/${id}?redirect=https://other.example`, 'javascript:alert(1)', `offbeat://post/%2F${id}`, `https://name:password@offbeat.example/post/${id}`]) assert.equal(parseAppLink(url, options), null, url);
  assert.equal(safeDestination('/account'), null);
});

test('notification payloads are account-scoped hints and authorized content determines the route', () => {
  assert.equal(notificationIntent({ url: `offbeat://post/${id}` }), null);
  const intent = notificationIntent({ notificationId: id, recipientId: other, reference: { type: 'post', id } });
  assert.equal(intent.path, '/notifications');
  assert.equal(destinationForNotification({ reference: { type: 'post', id } }), `/post/${id}`);
  assert.equal(destinationForNotification({ reference: { type: 'user', id }, sender: { username: 'River.Walk' } }), '/user/river.walk');
  assert.equal(destinationForNotification({ reference: { type: 'https://other.example', id } }), '/notifications');
});

test('a cold-start result cannot replace a newer intent and notification taps run once', () => {
  const queue = createIntentQueue(); const initial = queue.revision();
  queue.put({ kind: 'path', path: `/spot/${id}` });
  assert.equal(queue.put({ kind: 'path', path: `/post/${id}` }, { initialRevision: initial }), false);
  assert.equal(queue.peek().path, `/spot/${id}`);
  const intent = notificationIntent({ notificationId: id, recipientId: other });
  assert.equal(queue.put(intent, { responseKey: 'tap-1' }), true);
  const revision = queue.peek().revision;
  assert.equal(queue.matches(revision, id), false);
  assert.equal(queue.matches(revision, other), true);
  queue.clear(revision);
  assert.equal(queue.matches(revision, other), false);
  assert.equal(queue.put(intent, { responseKey: 'tap-1' }), false);
});
test('a cached notification discarded for a shared link cannot replay through the listener', () => {
  const queue = createIntentQueue();
  queue.rememberResponse('cached-other-account');
  queue.put({ kind: 'path', ...safeDestination(`/post/${id}`) });
  assert.equal(queue.put(notificationIntent({ notificationId: id, recipientId: other }), { responseKey: 'cached-other-account' }), false);
  assert.equal(queue.peek().path, `/post/${id}`);
});
