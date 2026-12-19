const bcrypt = require('bcrypt');
const { pool } = require('./db');

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('ADMIN_PASSWORD must be between 8 and 72 bytes');
  }

  const [existingUsers] = await pool.execute(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [email],
  );

  let userId;
  if (existingUsers.length > 0) {
    userId = existingUsers[0].id;
    await pool.execute("UPDATE users SET role = 'admin' WHERE id = ?", [userId]);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      `INSERT INTO users (email, password_hash, display_name, role)
       VALUES (?, ?, 'Administrator', 'admin')`,
      [email, passwordHash],
    );
    userId = result.insertId;
  }

  await pool.execute(
    'INSERT IGNORE INTO user_stats (user_id, xp, streak, hearts) VALUES (?, 0, 0, 5)',
    [userId],
  );
}

module.exports = { seedAdmin };
