/**
 * Errors we deliberately throw from controllers and services.
 * Anything else is treated as a bug and returns a generic 500 in production.
 */
export class ApiError extends Error {
  constructor(statusCode, message, { code = 'error', fields, meta } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    if (fields) this.fields = fields;
    if (meta) this.meta = meta;
    this.isOperational = true;
  }

  static badRequest(message = 'Invalid request', options) {
    return new ApiError(400, message, { code: 'bad_request', ...options });
  }

  static unauthorized(message = 'You need to sign in to do that') {
    return new ApiError(401, message, { code: 'unauthorized' });
  }

  static forbidden(message = 'You are not allowed to do that') {
    return new ApiError(403, message, { code: 'forbidden' });
  }

  static notFound(message = 'Not found') {
    return new ApiError(404, message, { code: 'not_found' });
  }

  static conflict(message, options) {
    return new ApiError(409, message, { code: 'conflict', ...options });
  }

  static validation(fields, message = 'Some fields need attention') {
    return new ApiError(400, message, { code: 'validation_error', fields });
  }
}
