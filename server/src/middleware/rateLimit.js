import rateLimit from 'express-rate-limit';

/**
 * Protects the auth endpoints from credential stuffing and signup spam.
 * Applied in the auth router.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attempts. Please wait a few minutes and try again.',
    code: 'rate_limited',
  },
});

/** Media is expensive to store and serve, so uploads are budgeted per hour. */
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'That is a lot of photos. Try again in an hour.',
    code: 'rate_limited',
  },
});

/** Stops one account or IP from filling the map with spots. */
export const createPlaceLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'You have added a lot of places today. Try again in an hour.',
    code: 'rate_limited',
  },
});
