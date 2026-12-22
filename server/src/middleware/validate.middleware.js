import { AppError } from '../utils/AppError.js';

export function validate(schemas = {}) {
  return async (req, _res, next) => {
    try {
      const targets = ['params', 'query', 'body'];
      const validationErrors = [];

      for (const target of targets) {
        const schema = schemas[target];
        if (!schema) continue;

        const result = await schema.safeParseAsync(req[target]);
        if (!result.success) {
          for (const issue of result.error.issues) {
            validationErrors.push({
              location: target,
              field: issue.path.length > 0 ? issue.path.join('.') : target,
              message: issue.message,
            });
          }
        } else {
          req.validated = req.validated || {};
          req.validated[target] = result.data;
          if (target === 'body') {
            req.body = result.data;
          } else if (target === 'params') {
            req.params = result.data;
          }
        }
      }

      if (validationErrors.length > 0) {
        return next(
          new AppError(
            'Request validation failed.',
            400,
            'VALIDATION_ERROR',
            validationErrors
          )
        );
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}
