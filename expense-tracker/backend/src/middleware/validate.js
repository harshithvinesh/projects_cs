const AppError = require('../lib/AppError');

// validate({ body, query, params }) — each is an optional zod schema.
// Parsed values (unknown fields stripped) are put on req.valid; req.body is replaced too.
function validate(schemas) {
  return (req, res, next) => {
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: [part, ...issue.path].join('.'),
          message: issue.message,
        }));
        return next(new AppError('VALIDATION_ERROR', 400, 'Some fields are invalid', details));
      }
      req.valid[part] = result.data;
    }
    if (req.valid.body) req.body = req.valid.body;
    return next();
  };
}

module.exports = { validate };
