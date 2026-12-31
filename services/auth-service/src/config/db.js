const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME || 'english_learning',
  user: process.env.DB_USER || 'english_app',
  password: process.env.DB_PASSWORD || 'english_password',
  charset: 'utf8mb4',
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 5,
});

async function ensureSchema() {
  const [columns] = await pool.query(
    `SELECT COLUMN_NAME
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'users'
       AND COLUMN_NAME IN ('role', 'avatar', 'is_active')`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));

  if (!existingColumns.has('role')) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'learner' AFTER display_name",
    );
  }
  if (!existingColumns.has('avatar')) {
    await pool.query('ALTER TABLE users ADD COLUMN avatar VARCHAR(500) NULL AFTER role');
  }
  if (!existingColumns.has('is_active')) {
    await pool.query('ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER avatar');
  }
}

module.exports = { pool, ensureSchema };
