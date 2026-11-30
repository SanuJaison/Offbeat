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
