import { PushDevice, PushDelivery } from '../models/Push.js';
import { Notification, notificationPreferenceKeys } from '../models/Notification.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { UserBlock } from '../models/Social.js';
import { Post } from '../models/Post.js';
import { Spot } from '../models/Spot.js';
import { Collection } from '../models/Collection.js';
import { Conversation } from '../models/Conversation.js';
import { env } from '../config/env.js';
import { pushAvailable, cancelDeviceJobs } from './push-devices.js';
import { expoPushTransport } from './expo-push.js';
import mongoose from 'mongoose';

const day = 86400000;
const receiptDelay = 15 * 60000;
const activeStates = ['pending', 'receipt'];
export async function queuePushNotification(notification, transaction) {
  if (!pushAvailable()) return;
  const devices = await PushDevice.find({ user: notification.recipient, projectId: env.push.projectId, expiresAt: { $gt: new Date() } }).select('_id revision').session(transaction);
  const now = Date.now();
  for (const device of devices) await PushDelivery.updateOne({ notification: notification._id, device: device._id, deviceRevision: device.revision },
    { $setOnInsert: { recipient: notification.recipient, expiresAt: new Date(now + day), purgeAt: new Date(now + 7 * day) } }, { upsert: true, session: transaction });
}

async function eligible(job, now, receiptOnly = false) {
  const device = await PushDevice.findOne({ _id: job.device, user: job.recipient, revision: job.deviceRevision, projectId: env.push.projectId, expiresAt: { $gt: now } }).select('+token');
  if (!device || !(await Session.exists({ _id: device.session, user: job.recipient, expiresAt: { $gt: now } }))) return null;
  const user = await User.findOne({ _id: job.recipient, accountStatus: { $ne: 'deleting' } }).select('+notificationPreferences');
  if (!user) return null;
  // Receipts describe an already accepted handoff. Reading the in-app entry or
  // changing a preference must not prevent invalid-token receipt cleanup.
  if (receiptOnly) return { device };
  const notification = await Notification.findOne({ _id: job.notification, recipient: job.recipient, isRead: false });
  if (!user || !notification || user.notificationPreferences?.[notificationPreferenceKeys[notification.type]] === false) return null;
  if (!(await User.exists({ _id: notification.sender, accountStatus: { $ne: 'deleting' } }))) return null;
  const blocked = (await UserBlock.find({ $or: [{ blocker: job.recipient }, { blocked: job.recipient }] })).map((item) => String(item.blocker) === String(job.recipient) ? String(item.blocked) : String(item.blocker));
  if (blocked.includes(String(notification.sender))) return null;
  const id = notification.referenceId; const type = notification.referenceType;
  if (type === 'post') {
    const post = await Post.findOne({ _id: id, status: 'active' }).select('author spot');
    if (!post || blocked.includes(String(post.author)) || !(await Spot.exists({ _id: post.spot, status: 'active' }))) return null;
  } else if (type === 'collection') {
    const collection = await Collection.findById(id).select('owner visibility');
    if (!collection || blocked.includes(String(collection.owner)) || (collection.visibility !== 'public' && String(collection.owner) !== String(job.recipient))) return null;
  } else if (type === 'conversation') {
    const conversation = await Conversation.findOne({ _id: id, participants: job.recipient }).select('participants');
    if (!conversation || !conversation.participants.some((participant) => String(participant) === String(notification.sender)) || conversation.participants.some((participant) => blocked.includes(String(participant)))) return null;
  } else if (type === 'user') {
    if (blocked.includes(String(id)) || !(await User.exists({ _id: id, accountStatus: { $ne: 'deleting' } }))) return null;
  } else return null;
  return { device, notification, reference: { type, id: String(id) } };
}

export function privacyPayload(job, context, now = new Date()) {
  return { to: context.device.token, title: 'Offbeat', body: 'You have new activity on Offbeat.', sound: 'default', channelId: 'offbeat-activity',
    ttl: Math.max(0, Math.min(3600, Math.floor((job.expiresAt.getTime() - now.getTime()) / 1000))),
    data: { notificationId: String(job.notification), recipientId: String(job.recipient), reference: context.reference } };
}
async function authorizeHandoff(job, context, clock) {
  let authorization;
  await mongoose.connection.transaction(async (session) => {
    authorization = null; const now = clock();
    const user = await User.findOneAndUpdate({ _id: job.recipient, accountStatus: { $ne: 'deleting' }, [`notificationPreferences.${notificationPreferenceKeys[context.notification.type]}`]: { $ne: false } }, { $inc: { notificationRevision: 1 } }, { session, timestamps: false });
    if (!user) return;
    const activeSession = await Session.findOneAndUpdate({ _id: context.device.session, user: job.recipient, expiresAt: { $gt: now } }, { $inc: { pushRevision: 1 } }, { session, timestamps: false });
    if (!activeSession) return;
    const device = await PushDevice.findOneAndUpdate({ _id: job.device, user: job.recipient, session: activeSession._id, revision: job.deviceRevision, expiresAt: { $gt: now } }, { $inc: { dispatchRevision: 1 } }, { session, timestamps: false });
    if (!device) return;
    const notification = await Notification.findOneAndUpdate({ _id: job.notification, recipient: job.recipient, isRead: false }, { $inc: { pushRevision: 1 } }, { session, timestamps: false });
    if (!notification) return;
    const blocked = (await UserBlock.find({ $or: [{ blocker: job.recipient }, { blocked: job.recipient }] }).session(session)).map((item) => String(item.blocker) === String(job.recipient) ? String(item.blocked) : String(item.blocker));
    if (blocked.includes(String(notification.sender))) return;
    const id = notification.referenceId; const options = { session, timestamps: false };
    if (notification.referenceType === 'post') {
      const post = await Post.findOneAndUpdate({ _id: id, status: 'active', author: { $nin: blocked } }, { $inc: { revision: 1 } }, options);
      if (!post || !(await Spot.findOneAndUpdate({ _id: post.spot, status: 'active' }, { $inc: { revision: 1 } }, options))) return;
    } else if (notification.referenceType === 'collection') {
      if (!(await Collection.findOneAndUpdate({ _id: id, owner: { $nin: blocked }, $or: [{ visibility: 'public' }, { owner: job.recipient }] }, { $inc: { revision: 1 } }, options))) return;
    } else if (notification.referenceType === 'conversation') {
      if (!(await Conversation.findOneAndUpdate({ _id: id, participants: { $all: [job.recipient, notification.sender], $nin: blocked } }, { $inc: { revision: 1 } }, options))) return;
    } else if (notification.referenceType === 'user') {
      if (blocked.includes(String(id)) || !(await User.exists({ _id: id, accountStatus: { $ne: 'deleting' } }).session(session))) return;
    } else return;
    const at = clock();
    if (activeSession.expiresAt <= at || device.expiresAt <= at) return;
    const lockedUntil = new Date(at.getTime() + 60000);
    const committed = await PushDelivery.updateOne({ _id: job._id, state: 'pending', expiresAt: { $gt: at }, $and: [{ lockedUntil: job.lockedUntil }, { lockedUntil: { $gt: at } }] },
      { $set: { lockedUntil, handoffAuthorizedAt: at } }, { session });
    if (committed.matchedCount) authorization = { at, lockedUntil };
  });
  if (authorization) job.lockedUntil = authorization.lockedUntil;
  return authorization;
}
function providerError(result) {
  const code = result?.details?.error;
  const known = ['DeviceNotRegistered', 'MessageTooBig', 'MessageRateExceeded', 'MismatchSenderId', 'InvalidCredentials', 'UNAUTHORIZED'];
  return known.includes(code) ? code : 'provider_delivery_rejected';
}
async function terminal(job, state, code) {
  await PushDelivery.updateOne({ _id: job._id, state: job.state, lockedUntil: job.lockedUntil }, { $set: { state, lastError: code, lockedUntil: new Date(0) } });
  if (state === 'failed') console.warn(`[push] Job ${job.id} stopped (${code}).`);
}
async function invalidateDevice(job) {
  const device = await PushDevice.findOneAndDelete({ _id: job.device, revision: job.deviceRevision });
  if (device) await cancelDeviceJobs([device._id]);
}
async function retry(job, code, now, receipt = false) {
  const attempts = receipt ? job.receiptAttempts : job.attempts;
  if (attempts >= (receipt ? 6 : 5)) { await terminal(job, 'failed', code); return; }
  await PushDelivery.updateOne({ _id: job._id, state: job.state, lockedUntil: job.lockedUntil }, { $set: { lastError: code, lockedUntil: new Date(0), nextAttemptAt: new Date(now.getTime() + (receipt ? receiptDelay : Math.min(3600000, 30000 * 2 ** attempts))) } });
}

export async function runPushQueue({ transport = expoPushTransport, limit = 20, clock = () => new Date(), onlyIds, beforeDispatch } = {}) {
  if (!pushAvailable()) return { processed: 0, accepted: 0, receipts: 0, cancelled: 0 };
  const stats = { processed: 0, accepted: 0, receipts: 0, cancelled: 0 };
  for (let index = 0; index < limit; index++) {
    const now = clock();
    // Atomically claim one record. An interrupted process leaves a renewable lease,
    // not an in-memory-only event. A timeout may be retried; provider delivery is
    // best effort and cannot guarantee exactly one lock-screen presentation.
    const candidate = await PushDelivery.findOne({ state: { $in: activeStates }, nextAttemptAt: { $lte: now }, lockedUntil: { $lte: now }, ...(onlyIds ? { _id: { $in: onlyIds } } : {}) }).sort({ nextAttemptAt: 1 });
    if (!candidate) break;
    const job = await PushDelivery.findOneAndUpdate({ _id: candidate._id, state: candidate.state, nextAttemptAt: { $lte: now }, lockedUntil: { $lte: now } },
      { $set: { lockedUntil: new Date(now.getTime() + 60000) }, $inc: { [candidate.state === 'receipt' ? 'receiptAttempts' : 'attempts']: 1 } }, { returnDocument: 'after' });
    if (!job) continue;
    stats.processed++;
    if (job.attempts > 5 || job.receiptAttempts > 6) { await terminal(job, 'failed', 'retry_allowance_exhausted'); continue; }
    if (job.expiresAt <= now) { await terminal(job, 'cancelled', 'delivery_expired'); stats.cancelled++; continue; }
    const context = await eligible(job, now, job.state === 'receipt');
    if (!context) { await terminal(job, 'cancelled', 'no_longer_eligible'); stats.cancelled++; continue; }
    try {
      if (job.state === 'receipt') {
        const receipt = await transport.receipt(job.ticketId);
        if (!receipt) { await retry(job, 'receipt_unavailable', clock(), true); continue; }
        if (receipt.status === 'ok') { await terminal(job, 'complete', null); stats.receipts++; continue; }
        const code = providerError(receipt);
        if (code === 'DeviceNotRegistered') await invalidateDevice(job);
        else await terminal(job, 'failed', code);
        continue;
      }
      if (beforeDispatch) await beforeDispatch(job);
      const authorization = await authorizeHandoff(job, context, clock);
      if (!authorization) { await terminal(job, 'cancelled', 'handoff_revoked'); stats.cancelled++; continue; }
      // The final authorization commits before external I/O. A handoff already
      // authorized and in flight cannot be recalled by a later logout or block.
      const ticket = await transport.send(privacyPayload(job, context, clock()));
      if (ticket?.status === 'ok' && typeof ticket.id === 'string' && ticket.id.length <= 200 && ticket.id.length > 0) {
        await PushDelivery.updateOne({ _id: job._id, state: 'pending', lockedUntil: job.lockedUntil }, { $set: { state: 'receipt', ticketId: ticket.id, nextAttemptAt: new Date(clock().getTime() + receiptDelay), lockedUntil: new Date(0), lastError: null } }); stats.accepted++;
      } else {
        const code = providerError(ticket);
        if (code === 'DeviceNotRegistered') await invalidateDevice(job);
        else if (code === 'MessageRateExceeded') await retry(job, code, clock());
        else await terminal(job, 'failed', code);
      }
    } catch (error) {
      const code = ['provider_network_error', 'provider_rate_limited', 'provider_unavailable', 'provider_request_rejected', 'provider_invalid_response'].includes(error.code) ? error.code : 'provider_network_error';
      if (error.retryable === false) await terminal(job, 'failed', code); else await retry(job, code, clock(), job.state === 'receipt');
    }
  }
  return stats;
}

export async function prunePushDevices({ limit = 100, now = new Date(), onlyIds } = {}) {
  const devices = await PushDevice.find(onlyIds ? { _id: { $in: onlyIds } } : {}).sort({ lastCheckedAt: 1, _id: 1 }).limit(limit);
  for (const device of devices) {
    if (device.expiresAt <= now || !(await Session.exists({ _id: device.session, user: device.user, expiresAt: { $gt: now } })) || !(await User.exists({ _id: device.user, accountStatus: { $ne: 'deleting' } }))) {
      const removed = await PushDevice.deleteOne({ _id: device._id, revision: device.revision }); if (removed.deletedCount) await cancelDeviceJobs([device._id]);
    } else await PushDevice.updateOne({ _id: device._id, revision: device.revision }, { $set: { lastCheckedAt: now } }, { timestamps: false });
  }
}
export function startPushDelivery() {
  if (!pushAvailable()) return () => {};
  let running = false; let iterations = 0;
  const tick = async () => {
    if (running) return; running = true;
    try { if (iterations++ % 30 === 0) await prunePushDevices(); await runPushQueue(); }
    catch { console.warn('[push] Delivery queue retained for a later attempt.'); } finally { running = false; }
  };
  const timer = setInterval(tick, 10000); timer.unref(); void tick(); return () => clearInterval(timer);
}
