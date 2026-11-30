import { User } from '../models/User.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Requires a valid access token in `Authorization: Bearer <token>`.
 * Loads the user so deleted accounts cannot keep using an unexpired token.
 */
export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Sign in to continue');
  }

  const payload = verifyAccessToken(token);
  const user = await User.findById(payload.sub);

  if (!user) {
    throw ApiError.unauthorized('This account no longer exists');
  }

  req.user = user;
  next();
}
