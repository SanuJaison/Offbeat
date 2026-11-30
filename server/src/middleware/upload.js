import multer from 'multer';

import { MAX_PLACE_PHOTOS } from '../config/placeOptions.js';
import { MAX_IMAGE_BYTES } from '../services/storage.service.js';

/**
 * Images are held in memory and handed to the storage service, which validates
 * the actual bytes. Size is capped before the file ever reaches a controller.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: MAX_PLACE_PHOTOS },
});

export const uploadAvatar = upload.single('avatar');
export const uploadPlacePhotos = upload.array('photos', MAX_PLACE_PHOTOS);
