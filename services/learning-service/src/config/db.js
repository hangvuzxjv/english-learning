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
  let questionColumns = await getColumns('questions');
  if (!questionColumns.has('type')) {
    await pool.query(
      "ALTER TABLE questions ADD COLUMN `type` VARCHAR(50) NOT NULL DEFAULT 'multiple_choice'",
    );
    if (questionColumns.has('question_type')) {
      await pool.query('UPDATE questions SET `type` = question_type');
    }
  }
  if (!questionColumns.has('order_index')) {
    await pool.query('ALTER TABLE questions ADD COLUMN order_index INT UNSIGNED NOT NULL DEFAULT 0');
    if (questionColumns.has('sort_order')) {
      await pool.query('UPDATE questions SET order_index = sort_order');
    }
  }
  if (!questionColumns.has('explanation')) {
    await pool.query('ALTER TABLE questions ADD COLUMN explanation TEXT NULL');
  }
  if (!questionColumns.has('audio_text')) {
    await pool.query('ALTER TABLE questions ADD COLUMN audio_text TEXT NULL');
  }
  if (questionColumns.has('question_type')) {
    await pool.query('ALTER TABLE questions MODIFY COLUMN question_type VARCHAR(50) NULL DEFAULT NULL');
  }

  const optionColumns = await getColumns('question_options');
  if (!optionColumns.has('match_left')) {
    await pool.query('ALTER TABLE question_options ADD COLUMN match_left VARCHAR(500) NULL');
  }
  if (!optionColumns.has('match_right')) {
    await pool.query('ALTER TABLE question_options ADD COLUMN match_right VARCHAR(500) NULL');
  }
  if (!optionColumns.has('order_index')) {
    await pool.query('ALTER TABLE question_options ADD COLUMN order_index INT UNSIGNED NOT NULL DEFAULT 0');
    if (optionColumns.has('sort_order')) {
      await pool.query('UPDATE question_options SET order_index = sort_order');
    }
  }

  await ensureIndex('questions', 'idx_questions_lesson_order', 'lesson_id, order_index');
  await ensureIndex('question_options', 'idx_question_options_question_order', 'question_id, order_index');
}

module.exports = { pool, ensureSchema };
