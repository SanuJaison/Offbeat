import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

const ISSUER = 'offbeat-api';
const AUDIENCE = 'offbeat-app';

function sessionExpired() {
  return ApiError.unauthorized('Your session has expired. Please sign in again.');
}

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id, username: user.username }, env.accessTokenSecret, {
    expiresIn: env.accessTokenTtl,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
}

export function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, type: 'refresh', jti: randomUUID() }, env.refreshTokenSecret, {
    expiresIn: `${env.refreshTokenTtlDays}d`,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
}

function verify(token, secret, expectedType) {
  let payload;
  try {
    payload = jwt.verify(token, secret, { issuer: ISSUER, audience: AUDIENCE });
  } catch {
    throw sessionExpired();
  }

  // Keeps an access token from being used as a refresh token and vice versa.
  if (expectedType === 'access' && payload.type) throw sessionExpired();
  if (expectedType === 'refresh' && payload.type !== 'refresh') throw sessionExpired();

  return payload;
}

export function verifyAccessToken(token) {
  return verify(token, env.accessTokenSecret, 'access');
}

export function verifyRefreshToken(token) {
  return verify(token, env.refreshTokenSecret, 'refresh');
}

/** Refresh tokens are high-entropy already, so a fast SHA-256 digest is enough for storage. */
export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function refreshTokenExpiry() {
  return new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
}

export function accessTokenExpiry(accessToken) {
  return new Date(jwt.decode(accessToken).exp * 1000);
}
