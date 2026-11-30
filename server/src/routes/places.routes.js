import { Router } from 'express';

import * as placesController from '../controllers/places.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { createPlaceLimiter, uploadLimiter } from '../middleware/rateLimit.js';
import { uploadPlacePhotos } from '../middleware/upload.js';
import { validate, validateQuery } from '../middleware/validate.js';
import { createPlaceSchema, listPlacesQuery } from '../validators/places.validator.js';

const router = Router();

// Literal paths before the slug route.
router.get('/options', placesController.listOptions);
router.get('/', validateQuery(listPlacesQuery), placesController.list);
router.post(
  '/',
  requireAuth,
  createPlaceLimiter,
  uploadPlacePhotos,
  validate(createPlaceSchema),
  placesController.create,
);
router.post(
  '/:slug/photos',
  requireAuth,
  uploadLimiter,
  uploadPlacePhotos,
  placesController.addPhotos,
);
router.get('/:slug', placesController.getBySlug);

export default router;
