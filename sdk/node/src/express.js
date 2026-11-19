
function createExpressErrorHandler(captureException) {
  return function squawkErrorHandler(err, req, res, next) {
    captureException(err, {
      url: req.path || null,
      method: req.method || null
    }).catch(() => {
      // Error reporting must not break Express error handling.
    });

    next(err);
  };
}

module.exports = { createExpressErrorHandler };
