import { Router } from 'express';

import * as placesController from '../controllers/places.controller.js';
import { validateQuery } from '../middleware/validate.js';
import { listPlacesQuery } from '../validators/places.validator.js';

const router = Router();

// Literal paths before the slug route.
router.get('/options', placesController.listOptions);
router.get('/', validateQuery(listPlacesQuery), placesController.list);
router.get('/:slug', placesController.getBySlug);

export default router;
