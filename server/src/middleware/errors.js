export class ApiError extends Error {
  constructor(status, message, code = 'request_failed', fields) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}

export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) fields[issue.path[0] || 'form'] ??= issue.message;
      throw new ApiError(400, 'Check the highlighted fields.', 'validation_error', fields);
    }
    req.body = result.data;
    next();
  };
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error instanceof ApiError ? error.status : 500;
  let message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
  let code = error instanceof ApiError ? error.code : 'internal_error';
  let fields = error instanceof ApiError ? error.fields : undefined;
  if (error.code === 11000) {
    status = 409; code = 'already_exists'; message = 'An account with those details already exists.';
    const field = Object.keys(error.keyPattern || {})[0];
    if (['email', 'username'].includes(field)) fields = { [field]: `That ${field} is already in use.` };
  } else if (error.type === 'entity.parse.failed') {
    status = 400; code = 'invalid_json'; message = 'Send a valid JSON request.';
  } else if (error.type === 'entity.too.large') {
    status = 413; code = 'request_too_large'; message = 'This request is too large.';
  } else if (error.name === 'MulterError') {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const field = req.path.includes('/media/photos') ? 'photos' : 'avatar';
    code = 'invalid_upload'; message = status === 413 ? 'Choose an image smaller than 5 MB.' : field === 'photos' ? 'Upload 1–6 images using the photos field.' : 'Upload one image using the avatar field.';
    fields = { [field]: message };
  } else if (['MongoServerSelectionError', 'MongooseServerSelectionError'].includes(error.name)) {
    status = 503; code = 'database_unavailable'; message = 'The service is temporarily unavailable. Try again shortly.';
  }
  if (status >= 500) console.error(`[api] ${req.method} ${req.path}: ${code}`);
  res.status(status).json({ success: false, message, code, ...(fields ? { fields } : {}), ...(error instanceof ApiError && error.meta ? { meta: error.meta } : {}) });
}
