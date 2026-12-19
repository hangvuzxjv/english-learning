const { timingSafeEqual } = require('crypto');
const { AppError } = require('./errorHandler');

function verifyInternalToken(req, res, next) {
  const expected = process.env.INTERNAL_SERVICE_TOKEN || '';
  const provided = req.get('x-internal-token') || '';
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);

  if (
    expectedBuffer.length < 32 ||
    expectedBuffer.length !== providedBuffer.length ||
    !timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return next(new AppError(401, 'Invalid internal service token'));
  }
  return next();
}

module.exports = { verifyInternalToken };
