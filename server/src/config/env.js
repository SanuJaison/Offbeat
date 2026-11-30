import 'dotenv/config';

/**
 * Development-only fallbacks so the API can boot before auth is wired up.
 * In production a missing secret is a startup error, never a silent default.
 */
const DEV_FALLBACK_SECRETS = {
  JWT_ACCESS_SECRET: 'dev-only-access-secret-change-before-deploying',
  JWT_REFRESH_SECRET: 'dev-only-refresh-secret-change-before-deploying',
};

function fail(message) {
  console.error(`[env] ${message}`);
  process.exit(1);
}

function read(name) {
  return process.env[name]?.trim();
}

function required(name) {
  const value = read(name);
  if (!value) {
    fail(`Missing required environment variable: ${name}. Copy .env.example to .env and fill it in.`);
  }
  return value;
}

function secret(name) {
  const value = read(name);
  if (value) return value;
  if (process.env.NODE_ENV === 'production') {
    fail(`${name} must be set in production.`);
  }
  return DEV_FALLBACK_SECRETS[name];
}

function positiveInteger(name, fallback, { max } = {}) {
  const raw = read(name);
  if (!raw) return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0 || (max && value > max)) {
    fail(`${name} must be a positive integer${max ? ` up to ${max}` : ''}.`);
  }
  return value;
}

const nodeEnv = read('NODE_ENV') || 'development';

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: positiveInteger('PORT', 4000, { max: 65535 }),
  mongoUri: required('MONGODB_URI'),

  accessTokenSecret: secret('JWT_ACCESS_SECRET'),
  refreshTokenSecret: secret('JWT_REFRESH_SECRET'),
  accessTokenTtl: read('ACCESS_TOKEN_TTL') || '15m',
  refreshTokenTtlDays: positiveInteger('REFRESH_TOKEN_TTL_DAYS', 30),

  cloudinary: {
    cloudName: read('CLOUDINARY_CLOUD_NAME') || '',
    apiKey: read('CLOUDINARY_API_KEY') || '',
    apiSecret: read('CLOUDINARY_API_SECRET') || '',
  },

  corsOrigins: (read('CORS_ORIGINS') || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

/** True when the API can upload to Cloudinary instead of local disk. */
export const cloudinaryConfigured = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret,
);

if (!env.isProduction) {
  if (env.accessTokenSecret.startsWith('dev-only-')) {
    console.warn('[env] JWT secrets are using development fallbacks.');
  }
  if (!cloudinaryConfigured) {
    console.warn('[env] Cloudinary is not configured. Media will be stored locally in development.');
  }
}
