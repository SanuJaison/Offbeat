import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../services/auth.js';
import { ApiError, validate } from '../middleware/errors.js';
import { objectId } from '../validators/spots.js';
import { pageSchema } from '../validators/posts.js';
import { visitSchema, checkInSchema } from '../validators/visits.js';
import { recordVisit, myVisits, spotVisits } from '../services/visits.js';
import { reputationPolicy } from '../config/reputation.js';
import { reputationSummary, reputationLedger } from '../services/reputation.js';

const router = Router(); const send = (res, data, status = 200) => res.status(status).json({ success: true, data });
const visitLimit = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { success: false, code: 'rate_limited', message: 'Please wait a moment before recording another visit.' } });
function id(value) { const parsed = objectId.safeParse(value); if (!parsed.success) throw new ApiError(400, 'Invalid reference.', 'invalid_id'); return parsed.data; }
function page(input) { const parsed = pageSchema.safeParse(input); if (!parsed.success) throw new ApiError(400, 'Invalid pagination options.', 'invalid_query'); return parsed.data; }
const optionalAuth = (req, res, next) => req.get('authorization') ? requireAuth(req, res, next) : next();

router.post('/visits', requireAuth, visitLimit, validate(visitSchema), async (req, res) => send(res, await recordVisit(req.body, req.user._id), 201));
router.post('/visits/check-in', requireAuth, visitLimit, validate(checkInSchema), async (req, res) => send(res, await recordVisit(req.body, req.user._id, true), 201));
router.get('/users/me/visits', requireAuth, async (req, res) => send(res, await myVisits(req.user._id, page(req.query))));
router.get('/users/:id/visits', requireAuth, async (req, res) => { if (id(req.params.id) !== req.user.id) throw new ApiError(403, 'Visit history is private.', 'forbidden'); send(res, await myVisits(req.user._id, page(req.query))); });
router.get('/spots/:id/visits', optionalAuth, async (req, res) => send(res, await spotVisits(id(req.params.id), req.user?._id)));
router.get('/reputation/policy', (req, res) => send(res, { policy: reputationPolicy }));
router.get('/users/me/reputation', requireAuth, async (req, res) => send(res, await reputationLedger(req.user._id, page(req.query))));
router.get('/users/:id/reputation', async (req, res) => send(res, await reputationSummary(id(req.params.id))));
export default router;
