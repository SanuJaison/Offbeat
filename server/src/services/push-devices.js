import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { PushDevice, PushDelivery } from '../models/Push.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errors.js';

export const pushAvailable = () => env.push.enabled && Boolean(env.push.projectId);
export const pushTokenHash = (token) => createHash('sha256').update(token).digest('hex');
const unfinished = ['pending', 'receipt'];
export async function pushDeviceStatus(user, session) {
  const devices = await PushDevice.find({ user, session, expiresAt: { $gt: new Date() } });
  return { available: pushAvailable(), enabled: devices.length > 0, projectId: env.push.projectId || null,
    devices: devices.map((device) => ({ id: device.id, platform: device.platform, createdAt: device.createdAt, updatedAt: device.updatedAt })) };
}
export async function cancelDeviceJobs(ids, transaction) {
  if (ids.length) await PushDelivery.updateMany({ device: { $in: ids }, state: { $in: unfinished } }, { $set: { state: 'cancelled', lastError: 'device_revoked', lockedUntil: new Date(0) } }, { session: transaction });
}
export async function revokeSessionPush(sessionId, transaction) {
  const devices = await PushDevice.find({ session: sessionId }).select('_id').session(transaction);
  await cancelDeviceJobs(devices.map((device) => device._id), transaction);
  await PushDevice.deleteMany({ session: sessionId }, { session: transaction });
}
export async function registerPushDevice(input, user, sessionId) {
  if (!pushAvailable()) throw new ApiError(503, 'Device notifications are not configured yet.', 'push_not_configured');
  if (input.projectId !== env.push.projectId) throw new ApiError(400, 'This build belongs to a different notification project.', 'push_project_mismatch');
  const tokenHash = pushTokenHash(input.expoPushToken);
  await mongoose.connection.transaction(async (transaction) => {
    const account = await User.updateOne({ _id: user, accountStatus: { $ne: 'deleting' } }, { $inc: { notificationRevision: 1 } }, { session: transaction });
    if (!account.matchedCount) throw new ApiError(401, 'Sign in again.', 'session_expired');
    const session = await Session.findOneAndUpdate({ _id: sessionId, user, expiresAt: { $gt: new Date() } }, { $inc: { pushRevision: 1 } }, { session: transaction, returnDocument: 'after' });
    if (!session) throw new ApiError(401, 'Sign in again.', 'session_expired');
    const current = await PushDevice.findOne({ session: sessionId }).select('+tokenHash').session(transaction);
    const transferred = await PushDevice.findOne({ tokenHash }).select('+registrationId').session(transaction);
    if (current && String(current._id) !== String(transferred?._id)) {
      await cancelDeviceJobs([current._id], transaction); await PushDevice.deleteOne({ _id: current._id }, { session: transaction });
    }
    if (await PushDevice.countDocuments({ user, expiresAt: { $gt: new Date() }, ...(transferred ? { _id: { $ne: transferred._id } } : {}) }).session(transaction) >= 5) throw new ApiError(409, 'Sign out on another device before enabling more devices.', 'push_device_limit');
    const unchanged = transferred && String(transferred.user) === String(user) && String(transferred.session) === String(sessionId) && transferred.projectId === input.projectId && (input.registrationId === undefined || transferred.registrationId === input.registrationId);
    if (transferred && !unchanged) await cancelDeviceJobs([transferred._id], transaction);
    const values = { user, session: sessionId, tokenHash, token: input.expoPushToken, platform: input.platform, projectId: input.projectId, expiresAt: session.expiresAt, ...(input.registrationId ? { registrationId: input.registrationId } : {}) };
    if (transferred) await PushDevice.updateOne({ _id: transferred._id }, { $set: values, ...(!unchanged ? { $inc: { revision: 1 } } : {}) }, { session: transaction });
    else await PushDevice.create([values], { session: transaction });
  });
  return pushDeviceStatus(user, sessionId);
}
export async function revokePushDevice(input, user, sessionId) {
  await mongoose.connection.transaction(async (transaction) => {
    const session = await Session.findOneAndUpdate({ _id: sessionId, user }, { $inc: { pushRevision: 1 } }, { session: transaction, returnDocument: 'after' });
    if (!session) throw new ApiError(401, 'Sign in again.', 'session_expired');
    const filter = { user, session: sessionId, ...(input.expoPushToken ? { tokenHash: pushTokenHash(input.expoPushToken) } : {}) };
    const devices = await PushDevice.find(filter).select('_id').session(transaction); await cancelDeviceJobs(devices.map((device) => device._id), transaction);
    await PushDevice.deleteMany(filter, { session: transaction });
  });
  return pushDeviceStatus(user, sessionId);
}
