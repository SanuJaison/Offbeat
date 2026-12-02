import { createHmac, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User, serializeUser } from '../models/User.js';
import { Session } from '../models/Session.js';
import { ApiError } from '../middleware/errors.js';
import { disconnectSession } from '../realtime.js';
import { activeAccount, protectMutation } from './account-lifecycle.js';
import { revokeSessionPush } from './push-devices.js';

const issuer = 'offbeat-api';
const audience = 'offbeat-mobile';
// Fictional starter profiles can participate in seeded stories but cannot sign in.
const authenticatable = { ...activeAccount, seedBatch: { $in: [null, ''] } };
const dummyHash = '$2b$12$Eu.olmOClaW/nuI4an6ba.G4jW2BcRPDbeynBMj0zZoSNm5/G9Xxm';
const sessionError = () => new ApiError(401, 'Your session has expired. Sign in again.', 'session_expired');

export function hashRefreshToken(token) {
  return createHmac('sha256', env.refreshSecret).update(token).digest('hex');
}

function accessTokenFor(user, sessionId) {
  const accessToken = jwt.sign({ type: 'access', sid: String(sessionId) }, env.accessSecret, {
    subject: String(user._id), issuer, audience, algorithm: 'HS256', expiresIn: env.accessTtl,
  });
  return { accessToken, accessTokenExpiresAt: new Date(jwt.decode(accessToken).exp * 1000).toISOString() };
}

async function newSession(user) {
  const refreshToken = randomBytes(48).toString('base64url');
  let session;
  await mongoose.connection.transaction(async (transaction) => {
    const active = await User.updateOne({ _id: user._id, ...authenticatable }, { $inc: { authRevision: 1 } }, { session: transaction });
    if (!active.matchedCount) throw sessionError();
    [session] = await Session.create([{ user: user._id, tokenHash: hashRefreshToken(refreshToken), expiresAt: new Date(Date.now() + env.refreshDays * 86400000) }], { session: transaction });
  });
  return { user: serializeUser(user, { owner: true }), tokens: { ...accessTokenFor(user, session._id), refreshToken } };
}

export async function registerAccount(input) {
  // The unique indexes also guard concurrent registrations.
  const taken = await User.findOne({ $or: [{ email: input.email }, { username: input.username }] }).select('+email');
  if (taken) {
    const fields = {};
    if (taken.email === input.email) fields.email = 'That email is already in use.';
    if (taken.username === input.username) fields.username = 'That username is already in use.';
    throw new ApiError(409, 'An account with those details already exists.', 'already_exists', fields);
  }
  const user = await User.create({
    username: input.username, email: input.email, displayName: input.displayName,
    passwordHash: await bcrypt.hash(input.password, 12),
  });
  return newSession(user);
}

export async function loginAccount({ email, password }) {
  const user = await User.findOne({ email, ...authenticatable }).select('+email +passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash || dummyHash);
  if (!user || !matches) throw new ApiError(401, 'Email or password is incorrect.', 'invalid_credentials');
  return newSession(user);
}

export async function rotateSession(refreshToken) {
  const replacement = randomBytes(48).toString('base64url');
  let session; let user;
  await mongoose.connection.transaction(async (transaction) => {
    const previous = await Session.findOne({ tokenHash: hashRefreshToken(refreshToken), expiresAt: { $gt: new Date() } }).session(transaction);
    if (!previous) throw sessionError();
    user = await User.findOneAndUpdate({ _id: previous.user, ...authenticatable }, { $inc: { authRevision: 1 } }, { session: transaction, returnDocument: 'after' }).select('+email');
    if (!user) throw sessionError();
    // The consumed credential is accepted only by logout, never by refresh.
    session = await Session.findOneAndUpdate({ _id: previous._id, tokenHash: hashRefreshToken(refreshToken) },
      { $set: { tokenHash: hashRefreshToken(replacement) }, $push: { logoutHashes: { $each: [hashRefreshToken(refreshToken)], $slice: -8 } } },
      { session: transaction, returnDocument: 'after' });
    if (!session) throw sessionError();
  });
  return { user: serializeUser(user, { owner: true }), tokens: { ...accessTokenFor(user, session._id), refreshToken: replacement } };
}

export async function endSession(refreshToken) {
  const hash = hashRefreshToken(refreshToken);
  // Recently consumed credentials may revoke the session, but can never refresh it.
  let session;
  await mongoose.connection.transaction(async (transaction) => {
    session = await Session.findOneAndDelete({ $or: [{ tokenHash: hash }, { logoutHashes: hash }] }, { session: transaction });
    if (session) await revokeSessionPush(session._id, transaction);
  });
  if (session) disconnectSession(session.id);
}

export async function authenticateAccessToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.accessSecret, { algorithms: ['HS256'], issuer, audience });
  } catch { throw sessionError(); }
  if (payload.type !== 'access' || !/^[a-f0-9]{24}$/i.test(payload.sub || '') || !/^[a-f0-9]{24}$/i.test(payload.sid || '')) throw sessionError();
  const session = await Session.findOne({ _id: payload.sid, user: payload.sub, expiresAt: { $gt: new Date() } });
  if (!session) throw sessionError();
  const user = await User.findOne({ _id: payload.sub, ...authenticatable }).select('+email');
  if (!user) throw sessionError();
  return { user, payload, session };
}

export async function requireAuth(req, res, next) {
  const match = /^Bearer ([^\s]+)$/.exec(req.get('authorization') || '');
  if (!match) throw new ApiError(401, 'Sign in to continue.', 'authentication_required');
  const { user, payload } = await authenticateAccessToken(match[1]);
  req.user = user;
  req.auth = payload;
  await protectMutation(req, res);
  next();
}
