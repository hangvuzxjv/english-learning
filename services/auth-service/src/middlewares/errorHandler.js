class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = 'AppError';
  }
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Invalid JSON payload',
    });
  }

  if (error.status === 413) {
    return res.status(413).json({
      success: false,
      data: null,
      message: 'Request body is too large',
    });
  }

  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) {
    console.error('Request failed:', error);
  }

  return res.status(status).json({
    success: false,
    data: null,
    message: status >= 500 ? 'Internal server error' : error.message,
  });
}

module.exports = { AppError, errorHandler };
