import { ApiError } from '../utils/ApiError.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { TIMING_SAFE_DUMMY_HASH, hashPassword, verifyPassword } from '../utils/password.js';
import {
  accessTokenExpiry,
  hashToken,
  refreshTokenExpiry,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

function sessionExpired() {
  return ApiError.unauthorized('Your session has expired. Please sign in again.');
}

/**
 * Creates an access/refresh pair and records the refresh token's hash.
 * The raw refresh token only ever exists on the client.
 */
async function issueSession(user, req) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: refreshTokenExpiry(),
    userAgent: req?.get('user-agent')?.slice(0, 200) ?? '',
    ipAddress: req?.ip ?? '',
  });

  return { accessToken, refreshToken, accessTokenExpiresAt: accessTokenExpiry(accessToken) };
}

export async function register({ username, email, password, displayName }, req) {
  const [usernameTaken, emailTaken] = await Promise.all([
    User.exists({ username }),
    User.exists({ email }),
  ]);

  const fields = {};
  if (usernameTaken) fields.username = 'That username is already taken';
  if (emailTaken) fields.email = 'An account with this email already exists';
  if (Object.keys(fields).length > 0) throw ApiError.validation(fields);

  const user = await User.create({
    username,
    email,
    passwordHash: await hashPassword(password),
    displayName,
  });

  return { user, tokens: await issueSession(user, req) };
}

export async function login({ email, password }, req) {
  const user = await User.findOne({ email }).select('+passwordHash');

  // Always compare against a hash so a missing account and a wrong password take similar time.
  const passwordMatches = await verifyPassword(
    password,
    user?.passwordHash ?? TIMING_SAFE_DUMMY_HASH,
  );

  if (!user || !passwordMatches) {
    throw new ApiError(401, 'Email or password is incorrect', { code: 'invalid_credentials' });
  }

  return { user, tokens: await issueSession(user, req) };
}

export async function refresh(refreshToken, req) {
  verifyRefreshToken(refreshToken);
  const tokenHash = hashToken(refreshToken);

  // Atomically consume the token so two parallel refreshes cannot both succeed.
  const consumed = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date() } },
  );

  if (!consumed) {
    const reused = await RefreshToken.findOne({ tokenHash });

    // A rotated token was replayed: assume it was stolen and end every session for that user.
    if (reused?.revokedAt) {
      await RefreshToken.updateMany(
        { user: reused.user, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      console.warn('[auth] replayed refresh token; all sessions revoked for', reused.user.toString());
    }

    throw sessionExpired();
  }

  const user = await User.findById(consumed.user);
  if (!user) throw sessionExpired();

  return { user, tokens: await issueSession(user, req) };
}

/**
 * Revokes a refresh token. Does not require the token to still be valid, so a client
 * logging out with an expired session still cleans up its record.
 */
export async function logout(refreshToken) {
  await RefreshToken.updateOne(
    { tokenHash: hashToken(refreshToken), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}
