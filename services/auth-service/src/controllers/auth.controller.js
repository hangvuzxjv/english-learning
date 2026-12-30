const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { toPublicUser } = require('../utils/users');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const minimumPasswordLength = 8;

function validateEmail(email) {
  if (typeof email !== 'string') {
    throw new AppError(400, 'A valid email is required');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail.length > 255 || !emailPattern.test(normalizedEmail)) {
    throw new AppError(400, 'A valid email is required');
  }
  return normalizedEmail;
}

function validatePassword(password, fieldName) {
  if (
    typeof password !== 'string' ||
    password.length < minimumPasswordLength ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new AppError(400, `${fieldName} must be between 8 and 72 bytes`);
  }
}

function validateName(name) {
  if (typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 100) {
    throw new AppError(400, 'Name must be between 1 and 100 characters');
  }
  return name.trim();
}

async function getUserById(id) {
  const [rows] = await pool.execute(
    `SELECT id, email, display_name, avatar, role, is_active, created_at, updated_at
     FROM users WHERE id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

async function register(req, res) {
  const email = validateEmail(req.body.email);
  validatePassword(req.body.password, 'Password');
  const name = validateName(req.body.name);
  const passwordHash = await bcrypt.hash(req.body.password, 12);
  const connection = await pool.getConnection();
  let userId;

  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      `INSERT INTO users (email, password_hash, display_name, role)
       VALUES (?, ?, ?, 'learner')`,
      [email, passwordHash, name],
    );
    userId = result.insertId;
    await connection.execute(
      'INSERT INTO user_stats (user_id, xp, streak, hearts) VALUES (?, 0, 0, 5)',
      [userId],
    );
    await connection.commit();
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Registration rollback failed:', rollbackError);
    }
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Email is already registered');
    }
    throw error;
  } finally {
    connection.release();
  }

  const user = await getUserById(userId);
  res.status(201).json({
    success: true,
    data: { user: toPublicUser(user) },
    message: 'Account created',
  });
}

async function login(req, res) {
  const email = validateEmail(req.body.email);
  if (typeof req.body.password !== 'string' || req.body.password.length === 0) {
    throw new AppError(400, 'Password is required');
  }

  const [rows] = await pool.execute(
    `SELECT id, email, password_hash, display_name, avatar, role, is_active, created_at, updated_at
     FROM users WHERE email = ? LIMIT 1`,
    [email],
  );
  const userRow = rows[0];
  if (!userRow || !(await bcrypt.compare(req.body.password, userRow.password_hash))) {
    throw new AppError(401, 'Invalid email or password');
  }
  if (!userRow.is_active) {
    throw new AppError(403, 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
  }

  const accessToken = jwt.sign(
    { sub: String(userRow.id), email: userRow.email, role: userRow.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' },
  );
  res.json({
    success: true,
    data: { accessToken, user: toPublicUser(userRow) },
    message: 'Login successful',
  });
}

module.exports = { register, login, getUserById, validateEmail, validatePassword, validateName };
