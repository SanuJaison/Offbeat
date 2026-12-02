import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../services/auth.js';
import { ApiError, validate } from '../middleware/errors.js';
import { objectId, spotSchema, spotUpdateSchema, parseSpotQuery, mapQuerySchema } from '../validators/spots.js';
import { mapDiscovery } from '../services/map-discovery.js';
import { createSpot, getSpot, updateSpot, deleteSpot, listSpots } from '../services/spots.js';
import { MediaAsset, serializeMedia } from '../models/MediaAsset.js';
import { MAX_IMAGE_BYTES, validateImage, uploadSpotPhoto, removeSpotPhoto } from '../services/media.js';

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ success: true, data });
const photoLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { success: false, code: 'rate_limited', message: 'Too many uploads. Please try again later.' },
});
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 6, fields: 0 } }).array('photos', 6);

function readId(value) {
  const result = objectId.safeParse(value);
  if (!result.success) throw new ApiError(400, 'This reference is not valid.', 'invalid_id');
  return result.data;
}

router.post('/media/photos', requireAuth, photoLimit, upload, async (req, res) => {
  if (!req.files?.length) throw new ApiError(400, 'Add at least one photo.', 'invalid_image', { photos: 'Choose 1–6 photos.' });
  for (const file of req.files) validateImage(file.buffer, 'photos');
  const uploads = await Promise.allSettled(req.files.map(async (file) => {
    const image = await uploadSpotPhoto(file.buffer, req.user.id);
    try { return await MediaAsset.create({ ...image, owner: req.user._id }); }
    catch (error) { await removeSpotPhoto(image).catch(() => console.warn('[media] Failed upload cleanup needs retrying.')); throw error; }
  }));
  const assets = uploads.filter((result) => result.status === 'fulfilled').map((result) => result.value);
  const failed = uploads.find((result) => result.status === 'rejected');
  if (failed) {
    await Promise.allSettled(assets.map(async (asset) => { await removeSpotPhoto(asset); await MediaAsset.deleteOne({ _id: asset._id, owner: req.user._id, attachedSpot: null, attachedPost: null }); }));
    throw failed.reason;
  }
  send(res, { media: assets.map(serializeMedia) }, 201);
});

router.delete('/media/:id', requireAuth, async (req, res) => {
  const id = readId(req.params.id);
  const asset = await MediaAsset.findOneAndUpdate({ _id: id, owner: req.user._id, state: 'ready', attachedSpot: null, attachedPost: null }, { $set: { state: 'deleting' } }, { returnDocument: 'after' });
  if (!asset) {
    const owned = await MediaAsset.exists({ _id: id, owner: req.user._id });
    throw new ApiError(owned ? 409 : 404, owned ? 'This photo is already attached or being removed.' : 'Photo not found.', owned ? 'media_in_use' : 'not_found');
  }
  try {
    await removeSpotPhoto(asset);
    await MediaAsset.deleteOne({ _id: asset._id, owner: req.user._id, state: 'deleting' });
  } catch {
    await MediaAsset.updateOne({ _id: asset._id, owner: req.user._id }, { $set: { state: 'ready' } });
    throw new ApiError(502, 'The photo could not be removed. Please try again.', 'media_unavailable');
  }
  res.status(204).end();
});

async function browse(req, res, nearby) {
  let query;
  try { query = parseSpotQuery(req.query, nearby); }
  catch (error) { if (error.queryValidation) throw new ApiError(400, error.message, 'invalid_query'); throw error; }
  send(res, await listSpots(query));
}
router.get('/spots/map', (req, res, next) => req.get('authorization') ? requireAuth(req, res, next) : next(), async (req, res) => {
  const query = mapQuerySchema.safeParse(req.query);
  if (!query.success) throw new ApiError(400, query.error.issues[0].message, 'invalid_query');
  send(res, await mapDiscovery(query.data, req.user?._id));
});
router.get('/spots/nearby', (req, res) => browse(req, res, true));
router.get('/spots', (req, res) => browse(req, res, false));
router.post('/spots', requireAuth, validate(spotSchema), async (req, res) => send(res, { spot: await createSpot(req.body, req.user._id) }, 201));
router.get('/spots/:id', async (req, res) => send(res, { spot: await getSpot(readId(req.params.id)) }));
router.patch('/spots/:id', requireAuth, validate(spotUpdateSchema), async (req, res) => send(res, { spot: await updateSpot(readId(req.params.id), req.body, req.user._id) }));
router.delete('/spots/:id', requireAuth, async (req, res) => { await deleteSpot(readId(req.params.id), req.user._id); res.status(204).end(); });

export default router;
