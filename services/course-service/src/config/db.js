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
    await pool.query(
      `ALTER TABLE \`${tableName}\` ADD INDEX \`${indexName}\` (${columns})`,
    );
  }
}

async function ensureSchema() {
  const tableDefinitions = {
    courses: { order_index: 'INT UNSIGNED NOT NULL DEFAULT 0', is_published: 'BOOLEAN NOT NULL DEFAULT FALSE' },
    units: { order_index: 'INT UNSIGNED NOT NULL DEFAULT 0', is_published: 'BOOLEAN NOT NULL DEFAULT FALSE' },
    lessons: { order_index: 'INT UNSIGNED NOT NULL DEFAULT 0', is_published: 'BOOLEAN NOT NULL DEFAULT FALSE' },
  };

  for (const [tableName, definitions] of Object.entries(tableDefinitions)) {
    const columns = await getColumns(tableName);
    for (const [columnName, definition] of Object.entries(definitions)) {
      if (!columns.has(columnName)) {
        await pool.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definition}`);
      }
    }

    if (!columns.has('order_index') && columns.has('sort_order')) {
      await pool.query(`UPDATE \`${tableName}\` SET order_index = sort_order`);
    }
  }

  await ensureIndex('courses', 'idx_courses_published_order', 'is_published, order_index');
  await ensureIndex('units', 'idx_units_course_order', 'course_id, order_index');
  await ensureIndex('lessons', 'idx_lessons_unit_order', 'unit_id, order_index');
}

module.exports = { pool, ensureSchema };
