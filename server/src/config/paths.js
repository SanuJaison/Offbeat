import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Repository folder for the API, used to resolve local media storage. */
export const serverRoot = path.resolve(here, '../..');

// Local disk storage is the development fallback when Cloudinary is not configured.
export const uploadsRoot = path.join(serverRoot, 'uploads');
export const avatarsDir = path.join(uploadsRoot, 'avatars');
export const placesDir = path.join(uploadsRoot, 'places');

// Stored avatar URLs are relative to the API origin, never to a machine's LAN address.
export const UPLOADS_URL_PREFIX = '/uploads';
