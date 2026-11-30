import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { avatarsDir, placesDir, uploadsRoot, UPLOADS_URL_PREFIX } from '../config/paths.js';
import { ApiError } from '../utils/ApiError.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_AVATAR_BYTES = MAX_IMAGE_BYTES;

/**
 * File types are decided by magic bytes, not by the client's Content-Type,
 * which is trivial to fake.
 */
const SIGNATURES = [
  {
    ext: 'jpg',
    mime: 'image/jpeg',
    matches: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  },
  {
    ext: 'png',
    mime: 'image/png',
    matches: (buffer) =>
      buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    ext: 'webp',
    mime: 'image/webp',
    matches: (buffer) =>
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  return SIGNATURES.find((signature) => signature.matches(buffer)) ?? null;
}

/** Throws a field error the app can show next to the picker. */
export function assertImage(buffer, { field = 'image' } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw ApiError.validation({ [field]: 'Choose an image to upload' });
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw ApiError.validation({ [field]: 'Images must be 5 MB or smaller' });
  }

  const type = detectImageType(buffer);
  if (!type) {
    throw ApiError.validation({ [field]: 'Use a JPEG, PNG or WebP image' });
  }
  return type;
}

/** Kept as a named alias because the avatar flow reads better with it. */
export function assertAvatarImage(buffer) {
  return assertImage(buffer, { field: 'avatar' });
}

function uploadToCloudinary(buffer, { folder, publicId }) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: 'image',
        overwrite: false,
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

/**
 * Stores an image and returns `{ url, publicId }`. Cloudinary when configured,
 * local disk otherwise. Stored URLs stay relative so no machine's LAN address
 * is ever baked into the database.
 */
async function storeImage(buffer, { userId, folder, localDir, urlPrefix, field }) {
  const type = assertImage(buffer, { field });
  const id = `${userId}-${randomUUID()}`;

  if (cloudinaryConfigured) {
    try {
      const result = await uploadToCloudinary(buffer, { folder, publicId: id });
      return { url: result.secure_url, publicId: result.public_id };
    } catch (error) {
      // A configured-but-broken key must never silently pass in production.
      console.error('[storage] Cloudinary upload failed:', error.http_code ?? '', error.message);

      if (env.isProduction) {
        throw new ApiError(502, 'Photo uploads are temporarily unavailable. Please try again later.', {
          code: 'media_unavailable',
        });
      }

      console.warn(
        '[storage] Development fallback: saving this image to local disk. Fix the Cloudinary key to use Cloudinary.',
      );
    }
  }

  await mkdir(localDir, { recursive: true });
  const filename = `${id}.${type.ext}`;
  await writeFile(path.join(localDir, filename), buffer);
  return { url: `${urlPrefix}/${filename}`, publicId: filename };
}

export function storeAvatar(buffer, userId) {
  return storeImage(buffer, {
    userId,
    folder: 'offbeat/avatars',
    localDir: avatarsDir,
    urlPrefix: `${UPLOADS_URL_PREFIX}/avatars`,
    field: 'avatar',
  });
}

export function storePlacePhoto(buffer, userId) {
  return storeImage(buffer, {
    userId,
    folder: 'offbeat/places',
    localDir: placesDir,
    urlPrefix: `${UPLOADS_URL_PREFIX}/places`,
    field: 'photos',
  });
}

/**
 * Best-effort removal of a replaced image. Never throws: a failed cleanup must
 * not fail the upload that already succeeded.
 */
export async function deleteImage(image) {
  if (!image?.url) return;

  try {
    if (image.url.startsWith(`${UPLOADS_URL_PREFIX}/`)) {
      const relative = path.normalize(image.url.slice(UPLOADS_URL_PREFIX.length + 1));
      // Keep a hostile stored value from escaping the uploads folder.
      if (!relative.startsWith('..') && !path.isAbsolute(relative)) {
        await unlink(path.join(uploadsRoot, relative));
      }
      return;
    }

    if (cloudinaryConfigured && image.publicId) {
      await cloudinary.uploader.destroy(image.publicId, { resource_type: 'image' });
    }
  } catch (error) {
    console.warn('[storage] could not delete the previous image:', error.message);
  }
}
