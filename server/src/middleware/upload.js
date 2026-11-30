import multer from 'multer';

import { MAX_AVATAR_BYTES } from '../services/storage.service.js';

/**
 * Avatars are held in memory and handed to the storage service, which validates
 * the actual bytes. Size is capped before the file ever reaches a controller.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
});

export const uploadAvatar = upload.single('avatar');
