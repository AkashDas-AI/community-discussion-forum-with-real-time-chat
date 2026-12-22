import { env } from '../config/env.js';

export function errorHandler(err, _req, res, _next) {
  let statusCode = Number.isInteger(err?.statusCode) && err.statusCode >= 400 ? err.statusCode : 500;
  let code = err?.code || 'INTERNAL_SERVER_ERROR';
  let message = err?.message || 'An unexpected internal server error occurred.';
  let details = err?.details || null;

  // Malformed JSON body from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body.';
    details = null;
  }

  // Direct ZodError not already wrapped by validate() middleware
  if (err?.name === 'ZodError' && Array.isArray(err.issues)) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed.';
    details = err.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : 'input',
      message: issue.message,
    }));
  }

  // Request body exceeds configured size limit
  if (err?.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request payload exceeds the allowed size limit.';
    details = null;
  }

  const isUnexpected = !err?.isOperational && statusCode >= 500;

  if (env.isProduction) {
    if (isUnexpected) {
      message = 'An unexpected internal server error occurred.';
      code = 'INTERNAL_SERVER_ERROR';
      details = null;
    } else if (code === 'VALIDATION_ERROR') {
      // Avoid exposing internal validation schema details in production
      details = null;
    }
  }

  if (isUnexpected) {
    console.error('[ErrorHandler]', err?.message || err);
  }

  const responseBody = {
    success: false,
    error: {
      code,
      message,
    },
  };

  if (details) {
    responseBody.error.details = details;
  }

  if (!env.isProduction && err?.stack) {
    responseBody.error.stack = err.stack;
  }

  return res.status(statusCode).json(responseBody);
}
