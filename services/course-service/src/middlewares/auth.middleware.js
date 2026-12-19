const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');

function verifyToken(req, res, next) {
  const authorization = req.get('authorization');
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authentication token required'));
  }

  try {
    const payload = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
    if (!payload.sub || !payload.role) {
      throw new Error('Token payload is incomplete');
    }
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    return next();
  } catch (error) {
    return next(new AppError(401, 'Invalid or expired token'));
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return next(new AppError(403, 'Forbidden'));
    }
    return next();
  };
}

function optionalVerifyToken(req, res, next) {
  if (!req.get('authorization')) {
    return next();
  }
  return verifyToken(req, res, next);
}

module.exports = { verifyToken, requireRole, optionalVerifyToken };
