import { Router } from 'express';

import * as usersController from '../controllers/users.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { uploadAvatar } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/users.validator.js';

const router = Router();

// Literal paths first, so "interests" is never treated as a username.
router.get('/interests', usersController.listInterests);

router.patch('/me', requireAuth, validate(updateProfileSchema), usersController.updateMe);
router.post('/me/avatar', requireAuth, uploadLimiter, uploadAvatar, usersController.uploadMyAvatar);

router.get('/:username', usersController.getByUsername);

export default router;
