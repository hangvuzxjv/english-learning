const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const {
  getUserById,
  validateEmail,
  validateName,
  validatePassword,
} = require('./auth.controller');
const { toPublicUser } = require('../utils/users');

async function getMe(req, res) {
  const user = await getUserById(req.user.id);
  if (!user) {
    throw new AppError(404, 'User not found');
  }
  res.json({ success: true, data: { user: toPublicUser(user) }, message: 'User retrieved' });
}

async function updateMe(req, res) {
  const hasName = Object.prototype.hasOwnProperty.call(req.body, 'name');
  const hasAvatar = Object.prototype.hasOwnProperty.call(req.body, 'avatar');
  if (!hasName && !hasAvatar) {
    throw new AppError(400, 'Provide name or avatar to update');
  }

  const updates = [];
  const values = [];
  if (hasName) {
    updates.push('display_name = ?');
    values.push(validateName(req.body.name));
  }
  if (hasAvatar) {
    const avatar = req.body.avatar;
    if (avatar !== null && (typeof avatar !== 'string' || avatar.length > 500)) {
      throw new AppError(400, 'Avatar must be a string of at most 500 characters or null');
    }
    updates.push('avatar = ?');
    values.push(typeof avatar === 'string' ? avatar.trim() : null);
  }

  const existingUser = await getUserById(req.user.id);
  if (!existingUser) {
    throw new AppError(404, 'User not found');
  }

  values.push(req.user.id);
  await pool.execute(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);

  const user = await getUserById(req.user.id);
  res.json({ success: true, data: { user: toPublicUser(user) }, message: 'Profile updated' });
}

async function changePassword(req, res) {
  const { oldPassword, newPassword } = req.body;
  if (typeof oldPassword !== 'string' || oldPassword.length === 0) {
    throw new AppError(400, 'Old password is required');
  }
  validatePassword(newPassword, 'New password');

  const [rows] = await pool.execute(
    'SELECT password_hash FROM users WHERE id = ? LIMIT 1',
    [req.user.id],
  );
  if (rows.length === 0) {
    throw new AppError(404, 'User not found');
  }
  if (!(await bcrypt.compare(oldPassword, rows[0].password_hash))) {
    throw new AppError(401, 'Old password is incorrect');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await pool.execute(
    'UPDATE users SET password_hash = ? WHERE id = ?',
    [passwordHash, req.user.id],
  );
  res.json({ success: true, data: null, message: 'Password changed' });
}

async function listUsers(req, res) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
  if (!Number.isInteger(page) || !Number.isInteger(limit) || page < 1 || limit < 1 || limit > 100) {
    throw new AppError(400, 'Page must be positive and limit must be between 1 and 100');
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search.length > 100) {
    throw new AppError(400, 'Search must be at most 100 characters');
  }

  const whereClause = search ? 'WHERE email LIKE ? OR display_name LIKE ?' : '';
  const searchValue = `%${search}%`;
  const filterValues = search ? [searchValue, searchValue] : [];
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM users ${whereClause}`,
    filterValues,
  );
  const total = Number(countRows[0].total);
  const [rows] = await pool.execute(
    `SELECT id, email, display_name, avatar, role, created_at, updated_at
     FROM users ${whereClause}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...filterValues, limit, (page - 1) * limit],
  );

  res.json({
    success: true,
    data: {
      users: rows.map(toPublicUser),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    },
    message: 'Users retrieved',
  });
}

async function updateUserRole(req, res) {
  const userId = parseUserId(req.params.id);
  const { role } = req.body;
  if (role !== 'admin' && role !== 'learner') {
    throw new AppError(400, 'Role must be admin or learner');
  }

  const existingUser = await getUserById(userId);
  if (!existingUser) {
    throw new AppError(404, 'User not found');
  }
  await pool.execute('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
  const user = await getUserById(userId);
  res.json({ success: true, data: { user: toPublicUser(user) }, message: 'User role updated' });
}

async function deleteUser(req, res) {
  const userId = parseUserId(req.params.id);
  const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [userId]);
  if (result.affectedRows === 0) {
    throw new AppError(404, 'User not found');
  }
  res.json({ success: true, data: { id: userId }, message: 'User deleted' });
}

function parseUserId(value) {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new AppError(400, 'User id must be a positive integer');
  }
  return value;
}

module.exports = {
  getMe,
  updateMe,
  changePassword,
  listUsers,
  updateUserRole,
  deleteUser,
};
