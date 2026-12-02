import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { categories, moods, interests, priceRanges, settings } from './config/catalog.js';
import { databaseConnected } from './config/db.js';
import { mediaConfigured } from './config/env.js';
import { User, serializeUser } from './models/User.js';
import { registerAccount, loginAccount, rotateSession, endSession, requireAuth } from './services/auth.js';
import { uploadAvatar, removeAvatar, MAX_IMAGE_BYTES } from './services/media.js';
import { registerSchema, loginSchema, refreshSchema, profileSchema, deleteAccountSchema } from './validation.js';
import { deleteAccount } from './services/delete-account.js';
import { ApiError, validate } from './middleware/errors.js';
import spotRoutes from './routes/spots.js';
import postRoutes from './routes/posts.js';
import visitRoutes from './routes/visits.js';
import communityRoutes from './routes/community.js';
import locationRoutes from './routes/locations.js';

const router = Router();
const limitMessage = { success: false, code: 'rate_limited', message: 'Too many attempts. Please try again later.' };
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false, message: limitMessage });
const uploadLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: limitMessage });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0 } }).single('avatar');
const send = (res, data, status = 200) => res.status(status).json({ success: true, data });

router.get('/health', (req, res) => send(res, {
  status: databaseConnected() ? 'ok' : 'unavailable',
  database: databaseConnected() ? 'connected' : 'disconnected',
  cloudinary: mediaConfigured ? 'configured' : 'not_configured',
}, databaseConnected() ? 200 : 503));

router.get('/catalog', (req, res) => send(res, { categories, moods, interests, priceRanges, settings }));
router.use(spotRoutes);
router.use(postRoutes);
router.use(visitRoutes);
router.use(communityRoutes);
router.use(locationRoutes);

router.post('/auth/register', authLimit, validate(registerSchema), async (req, res) => send(res, await registerAccount(req.body), 201));
router.post('/auth/login', authLimit, validate(loginSchema), async (req, res) => send(res, await loginAccount(req.body)));
router.post('/auth/refresh', authLimit, validate(refreshSchema), async (req, res) => send(res, await rotateSession(req.body.refreshToken)));
router.post('/auth/logout', authLimit, validate(refreshSchema), async (req, res) => {
  await endSession(req.body.refreshToken);
  res.status(204).end();
});
router.get('/auth/me', requireAuth, (req, res) => send(res, { user: serializeUser(req.user, { owner: true }) }));
router.delete('/users/me', requireAuth, authLimit, validate(deleteAccountSchema), async (req, res) => { await deleteAccount(req.user._id, req.body.password); res.status(204).end(); });

router.patch('/users/me', requireAuth, validate(profileSchema), async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { $set: req.body }, { returnDocument: 'after', runValidators: true }).select('+email');
  if (!user) throw new ApiError(401, 'This account no longer exists.', 'session_expired');
  send(res, { user: serializeUser(user, { owner: true }) });
});

router.post('/users/me/avatar', requireAuth, uploadLimit, upload, async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose a photo first.', 'invalid_image', { avatar: 'Choose a photo first.' });
  const image = await uploadAvatar(req.file.buffer, req.user.id);
  let previous;
  try {
    // Return the preceding asset atomically, including when two uploads overlap.
    previous = await User.findByIdAndUpdate(req.user._id, { $set: { avatar: image } }, { returnDocument: 'before' }).select('+email');
    if (!previous) throw new ApiError(401, 'This account no longer exists.', 'session_expired');
  } catch (error) {
    await removeAvatar(image).catch(() => console.warn('[media] New asset cleanup will need retrying.'));
    throw error;
  }
  await removeAvatar(previous.avatar).catch(() => console.warn('[media] Replaced asset cleanup will need retrying.'));
  previous.avatar = image;
  send(res, { user: serializeUser(previous, { owner: true }) }, 201);
});

router.get('/users/:username', async (req, res) => {
  const username = req.params.username.trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,24}$/.test(username)) throw new ApiError(404, 'Profile not found.', 'not_found');
  const user = await User.findOne({ username });
  if (!user) throw new ApiError(404, 'Profile not found.', 'not_found');
  send(res, { user: serializeUser(user) });
});

export default router;
