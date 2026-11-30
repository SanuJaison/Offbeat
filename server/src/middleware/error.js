import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    code: 'not_found',
  });
}

/**
 * Single place where every error becomes the API's standard error envelope.
 * Express 5 forwards rejected promises here automatically, so controllers
 * do not need try/catch wrappers.
 */
export function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode ?? 500;
  let message = err.message || 'Something went wrong';
  let code = typeof err.code === 'string' ? err.code : 'internal_error';
  let fields = err.fields;

  // Mongoose schema validation
  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    code = 'validation_error';
    message = 'Some fields need attention';
    fields = Object.fromEntries(
      Object.entries(err.errors).map(([path, detail]) => [path, detail.message]),
    );
  }

  // Invalid ObjectId or similar cast failure
  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'invalid_value';
    message = `Invalid value for "${err.path}"`;
    fields = { [err.path]: 'This value is not valid' };
  }

  // MongoDB duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0] ?? 'value';
    statusCode = 409;
    code = 'duplicate_value';
    message = `That ${field} is already taken`;
    fields = { [field]: `That ${field} is already taken` };
  }

  // Database unreachable
  if (err.name === 'MongoServerSelectionError' || err.name === 'MongooseServerSelectionError') {
    statusCode = 503;
    code = 'database_unavailable';
    message = 'The database is unavailable. Try again shortly.';
  }

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'invalid_json';
    message = 'The request body is not valid JSON';
  }

  // Multer upload limits
  if (err.name === 'MulterError') {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    const tooMany = err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT';
    statusCode = tooLarge ? 413 : 400;
    code = 'upload_error';
    message = tooLarge
      ? 'Images must be 5 MB or smaller'
      : tooMany && err.field === 'photos'
        ? 'You can add up to 4 photos'
        : 'That upload could not be accepted';
    fields = { [err.field || 'file']: message };
  }

  if (statusCode >= 500) {
    console.error('[error]', req.method, req.originalUrl, err);
    if (env.isProduction) message = 'Something went wrong';
  } else if (!env.isProduction) {
    console.warn('[warn]', statusCode, code, message);
  }

  const body = { success: false, message, code };
  if (fields) body.fields = fields;
  if (err.meta) body.meta = err.meta;
  if (!env.isProduction && statusCode >= 500) body.stack = err.stack;

  res.status(statusCode).json(body);
}
