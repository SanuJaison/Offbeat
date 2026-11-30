import { ApiError } from '../utils/ApiError.js';

/**
 * Parses req.body with a Zod schema, replaces it with the cleaned values
 * (trimmed, lowercased, unknown keys stripped) and returns field-level errors.
 */
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
        if (!fields[key]) fields[key] = issue.message;
      }
      return next(ApiError.validation(fields));
    }

    req.body = result.data;
    return next();
  };
}

/**
 * Query strings are read-only in Express 5, so cleaned values go on
 * `req.validatedQuery` instead of overwriting `req.query`.
 */
export function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.length > 0 ? issue.path.join('.') : 'query';
        if (!fields[key]) fields[key] = issue.message;
      }
      return next(ApiError.validation(fields));
    }

    req.validatedQuery = result.data;
    return next();
  };
}
