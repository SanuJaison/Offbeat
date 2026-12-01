import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env, mediaConfigured } from '../config/env.js';
import { ApiError } from '../middleware/errors.js';

if (mediaConfigured) cloudinary.config({ ...env.cloudinary, secure: true });
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateImage(buffer, field = 'avatar') {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12 || buffer.length > MAX_IMAGE_BYTES) {
    throw new ApiError(400, 'Choose a JPEG, PNG or WebP image under 5 MB.', 'invalid_image', { [field]: 'Choose a valid image under 5 MB.' });
  }
  const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  const webp = buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  if (!png && !jpeg && !webp) throw new ApiError(400, 'Use a JPEG, PNG or WebP image.', 'invalid_image', { [field]: 'Use a JPEG, PNG or WebP image.' });
  return png ? 'png' : jpeg ? 'jpg' : 'webp';
}

export async function uploadAvatar(buffer, userId) {
  validateImage(buffer);
  if (!mediaConfigured) throw new ApiError(503, 'Photo uploads are not available yet.', 'media_unavailable');
  try {
    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        resource_type: 'image', folder: 'offbeat/fresh/avatars',
        public_id: `${userId}-${randomUUID()}`, overwrite: false,
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [{ width: 768, height: 768, crop: 'limit' }, { quality: 'auto', fetch_format: 'webp' }],
        timeout: 45000,
      }, (error, result) => error ? reject(error) : resolve(result));
      stream.end(buffer);
    });
    return { url: uploaded.secure_url, publicId: uploaded.public_id };
  } catch (error) {
    // Cloudinary also decodes the image: matching file signatures alone cannot pass malformed data.
    if (error.http_code === 400) throw new ApiError(400, 'This image could not be read. Choose another photo.', 'invalid_image', { avatar: 'Choose another JPEG, PNG or WebP image.' });
    throw new ApiError(502, 'Photo upload failed. Please try again.', 'media_unavailable');
  }
}

export async function removeAvatar(image) {
  // Never delete unrelated legacy assets or paths supplied by a client.
  if (!mediaConfigured || !image?.publicId?.startsWith('offbeat/fresh/avatars/')) return;
  await cloudinary.uploader.destroy(image.publicId, { resource_type: 'image', invalidate: true });
}

export async function uploadSpotPhoto(buffer, userId) {
  validateImage(buffer, 'photos');
  if (!mediaConfigured) throw new ApiError(503, 'Photo uploads are not available yet.', 'media_unavailable');
  try {
    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        resource_type: 'image', folder: 'offbeat/fresh/photos',
        public_id: `${userId}-${randomUUID()}`, overwrite: false,
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [{ width: 2000, height: 2000, crop: 'limit' }, { quality: 'auto', fetch_format: 'webp' }],
        timeout: 45000,
      }, (error, result) => error ? reject(error) : resolve(result));
      stream.end(buffer);
    });
    return { url: uploaded.secure_url, publicId: uploaded.public_id, width: uploaded.width, height: uploaded.height };
  } catch (error) {
    if (error.http_code === 400) throw new ApiError(400, 'One of these images could not be read. Choose another photo.', 'invalid_image', { photos: 'Use readable JPEG, PNG or WebP photos.' });
    throw new ApiError(502, 'Photo upload failed. Please try again.', 'media_unavailable');
  }
}

export async function removeSpotPhoto(image) {
  if (!mediaConfigured || !image?.publicId?.startsWith('offbeat/fresh/photos/')) throw new ApiError(400, 'This photo cannot be removed.', 'invalid_media');
  return cloudinary.uploader.destroy(image.publicId, { resource_type: 'image', invalidate: true });
}

export { cloudinary };
