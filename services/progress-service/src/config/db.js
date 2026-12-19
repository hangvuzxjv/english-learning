const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME || 'english_learning',
  user: process.env.DB_USER || 'english_app',
  password: process.env.DB_PASSWORD || 'english_password',
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 5,
});

async function getColumns(tableName) {
  const [rows] = await pool.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName],
  );
  return new Set(rows.map((row) => row.COLUMN_NAME));
}

async function ensureIndex(tableName, indexName, columns) {
  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
     LIMIT 1`,
    [tableName, indexName],
  );
  if (indexes.length === 0) {
    await pool.query(`ALTER TABLE \`${tableName}\` ADD INDEX \`${indexName}\` (${columns})`);
  }
}

async function ensureSchema() {
  let userStatsColumns = await getColumns('user_stats');
  if (!userStatsColumns.has('hearts_updated_at')) {
    await pool.query(
      'ALTER TABLE user_stats ADD COLUMN hearts_updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP',
    );
  }
  if (!userStatsColumns.has('last_activity_date')) {
    await pool.query('ALTER TABLE user_stats ADD COLUMN last_activity_date DATE NULL');
  }

  const progressColumns = await getColumns('user_progress');
  if (!progressColumns.has('attempt_count')) {
    await pool.query('ALTER TABLE user_progress ADD COLUMN attempt_count INT UNSIGNED NOT NULL DEFAULT 0');
  }
  if (!progressColumns.has('is_completed')) {
    await pool.query('ALTER TABLE user_progress ADD COLUMN is_completed BOOLEAN NOT NULL DEFAULT FALSE');
    await pool.query(
      'UPDATE user_progress SET is_completed = TRUE WHERE completed_at IS NOT NULL OR score >= 60',
    );
  }

  const achievementColumns = await getColumns('achievements');
  if (!achievementColumns.has('title')) {
    await pool.query('ALTER TABLE achievements ADD COLUMN title VARCHAR(100) NULL AFTER name');
  }

  await pool.query(
    `CREATE TABLE IF NOT EXISTS xp_history (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
       user_id BIGINT UNSIGNED NOT NULL,
       xp INT UNSIGNED NOT NULL,
       source VARCHAR(50) NOT NULL,
       created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       PRIMARY KEY (id),
       KEY idx_xp_history_created_user (created_at, user_id),
       CONSTRAINT fk_xp_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
     ) ENGINE=InnoDB`,
  );
  await ensureIndex('user_stats', 'idx_user_stats_last_activity', 'last_activity_date');
}

module.exports = { pool, ensureSchema };
