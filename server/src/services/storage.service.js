import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { avatarsDir, UPLOADS_URL_PREFIX } from '../config/paths.js';
import { ApiError } from '../utils/ApiError.js';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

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
export function assertAvatarImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw ApiError.validation({ avatar: 'Choose an image to upload' });
  }
  if (buffer.length > MAX_AVATAR_BYTES) {
    throw ApiError.validation({ avatar: 'Images must be 5 MB or smaller' });
  }

  const type = detectImageType(buffer);
  if (!type) {
    throw ApiError.validation({ avatar: 'Use a JPEG, PNG or WebP image' });
  }
  return type;
}

function uploadToCloudinary(buffer, userId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'offbeat/avatars',
        public_id: `${userId}-${Date.now()}`,
        resource_type: 'image',
        overwrite: false,
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

/**
 * Stores an avatar and returns `{ url, publicId }` in the shape the User model uses.
 * Cloudinary when configured, local disk otherwise.
 */
export async function storeAvatar(buffer, userId) {
  const type = assertAvatarImage(buffer);

  if (cloudinaryConfigured) {
    try {
      const result = await uploadToCloudinary(buffer, userId);
      return { url: result.secure_url, publicId: result.public_id };
    } catch (error) {
      // A configured-but-broken key must never silently pass in production.
      console.error(
        '[storage] Cloudinary upload failed:',
        error.http_code ?? '',
        error.message,
      );

      if (env.isProduction) {
        throw new ApiError(502, 'Photo uploads are temporarily unavailable. Please try again later.', {
          code: 'media_unavailable',
        });
      }

      console.warn(
        '[storage] Development fallback: saving this avatar to local disk. Fix the Cloudinary key to use Cloudinary.',
      );
    }
  }

  await mkdir(avatarsDir, { recursive: true });
  const filename = `${userId}-${randomUUID()}.${type.ext}`;
  await writeFile(path.join(avatarsDir, filename), buffer);
  return { url: `${UPLOADS_URL_PREFIX}/avatars/${filename}`, publicId: filename };
}

/**
 * Best-effort removal of a replaced avatar. Never throws: a failed cleanup must
 * not fail the upload that already succeeded.
 */
export async function deleteAvatar(avatar) {
  if (!avatar?.url) return;

  try {
    if (avatar.url.startsWith(`${UPLOADS_URL_PREFIX}/`)) {
      // basename() keeps a hostile stored value from escaping the avatars folder.
      await unlink(path.join(avatarsDir, path.basename(avatar.url)));
      return;
    }

    if (cloudinaryConfigured && avatar.publicId) {
      await cloudinary.uploader.destroy(avatar.publicId, { resource_type: 'image' });
    }
  } catch (error) {
    console.warn('[storage] could not delete the previous avatar:', error.message);
  }
}
