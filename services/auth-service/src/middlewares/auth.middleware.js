const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { AppError } = require('./errorHandler');

async function verifyToken(req, res, next) {
  const authorization = req.get('authorization');
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authentication token required'));
  }

  let payload;
  try {
    payload = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
    if (!payload.sub || !payload.role) {
      throw new Error('Token payload is incomplete');
    }
  } catch (error) {
    return next(new AppError(401, 'Invalid or expired token'));
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, email, role, is_active FROM users WHERE id = ? LIMIT 1',
      [payload.sub],
    );
    if (rows.length === 0) {
      return next(new AppError(401, 'Invalid or expired token'));
    }
    if (!rows[0].is_active) {
      return next(new AppError(403, 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.'));
    }
    req.user = { id: String(rows[0].id), email: rows[0].email, role: rows[0].role };
    return next();
  } catch (error) {
    return next(error);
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

module.exports = { verifyToken, requireRole };
