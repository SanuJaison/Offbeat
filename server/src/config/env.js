import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}. Set it in the service environment or server/.env.`);
  return value;
}

function integer(name, fallback, max, min = 1) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}.`);
  return value;
}

const accessSecret = required('JWT_ACCESS_SECRET');
const refreshSecret = required('JWT_REFRESH_SECRET');
if (accessSecret.length < 32 || refreshSecret.length < 32) throw new Error('JWT secrets must contain at least 32 characters.');
if (accessSecret === refreshSecret) throw new Error('Use different access and refresh secrets.');

const accessTtl = process.env.ACCESS_TOKEN_TTL?.trim() || '15m';
if (!/^\d+[smhd]$/.test(accessTtl)) throw new Error('ACCESS_TOKEN_TTL must be a duration such as 15m.');
const databaseName = process.env.MONGODB_DB_NAME?.trim() || 'offbeat_fresh';
if (!/^[a-zA-Z0-9_-]{1,63}$/.test(databaseName)) throw new Error('Invalid MONGODB_DB_NAME.');
const pushEnabled = process.env.EXPO_PUSH_ENABLED === 'true';
const pushProjectId = process.env.EXPO_PROJECT_ID?.trim() || '';
if (pushProjectId && !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(pushProjectId)) throw new Error('Invalid EXPO_PROJECT_ID.');
if (pushEnabled && !pushProjectId) throw new Error('EXPO_PROJECT_ID is required when push delivery is enabled.');

export const env = {
  production: process.env.NODE_ENV === 'production',
  port: integer('PORT', 4000, 65535),
  // Trust only the configured proxy hops; never all caller-supplied forwarded addresses.
  trustProxyHops: integer('TRUST_PROXY_HOPS', 0, 5, 0),
  mongoUri: required('MONGODB_URI'),
  databaseName,
  accessSecret,
  refreshSecret,
  accessTtl,
  refreshDays: integer('REFRESH_TOKEN_TTL_DAYS', 30, 365),
  cloudinary: {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
    api_key: process.env.CLOUDINARY_API_KEY?.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
  },
  origins: (process.env.CORS_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean),
  push: { enabled: pushEnabled, projectId: pushProjectId, accessToken: process.env.EXPO_ACCESS_TOKEN?.trim() || '' },
};

export const mediaConfigured = Boolean(env.cloudinary.cloud_name && env.cloudinary.api_key && env.cloudinary.api_secret);
