const mysql = require('mysql2/promise');

const defaultQuests = [
  ['weekly_lessons_5', 'Học 5 bài', 'Hoàn thành 5 bài học trong tuần này.', 'weekly', 'lessons_completed', 5, 'bronze'],
  ['weekly_xp_100', 'Kiếm 100 XP', 'Kiếm tổng cộng 100 XP trong tuần này.', 'weekly', 'xp_earned', 100, 'silver'],
  ['weekly_perfect_2', 'Hai bài hoàn hảo', 'Hoàn thành 2 bài học đạt điểm tối đa trong tuần này.', 'weekly', 'perfect_lessons', 2, 'gold'],
  ['weekly_review_15', 'Ôn đúng 15 câu', 'Trả lời đúng 15 câu hỏi ôn tập trong tuần này.', 'weekly', 'review_correct', 15, 'gold'],
  ['monthly_lessons_20', 'Học 20 bài', 'Hoàn thành 20 bài học trong tháng này.', 'monthly', 'lessons_completed', 20, 'bronze'],
  ['monthly_xp_500', 'Kiếm 500 XP', 'Kiếm tổng cộng 500 XP trong tháng này.', 'monthly', 'xp_earned', 500, 'silver'],
  ['monthly_streak_15', 'Streak 15 ngày', 'Duy trì chuỗi học liên tục 15 ngày.', 'monthly', 'streak_days', 15, 'gold'],
  ['monthly_perfect_8', 'Tám bài hoàn hảo', 'Hoàn thành 8 bài học đạt điểm tối đa trong tháng này.', 'monthly', 'perfect_lessons', 8, 'gold'],
];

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
  if (!userStatsColumns.has('daily_goal_xp')) {
    await pool.query('ALTER TABLE user_stats ADD COLUMN daily_goal_xp INT NOT NULL DEFAULT 20');
  }
  if (!userStatsColumns.has('gems')) {
    await pool.query('ALTER TABLE user_stats ADD COLUMN gems INT UNSIGNED NOT NULL DEFAULT 0');
  }
  if (!userStatsColumns.has('gems_earned')) {
    await pool.query('ALTER TABLE user_stats ADD COLUMN gems_earned INT UNSIGNED NOT NULL DEFAULT 0 AFTER gems');
    await pool.query('UPDATE user_stats SET gems_earned = gems');
  }
  if (!userStatsColumns.has('streak_freezes')) {
    await pool.query('ALTER TABLE user_stats ADD COLUMN streak_freezes TINYINT UNSIGNED NOT NULL DEFAULT 0');
  }
  const [heartColumns] = await pool.execute(
    `SELECT DATA_TYPE FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_stats' AND COLUMN_NAME = 'hearts'`,
  );
  if (heartColumns[0]?.DATA_TYPE === 'tinyint') {
    await pool.query('ALTER TABLE user_stats MODIFY hearts SMALLINT UNSIGNED NOT NULL DEFAULT 5');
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
  await pool.query(
    `CREATE TABLE IF NOT EXISTS user_daily_activity (
       user_id BIGINT UNSIGNED NOT NULL,
       activity_date DATE NOT NULL,
       xp_earned INT UNSIGNED NOT NULL DEFAULT 0,
       lessons_completed INT UNSIGNED NOT NULL DEFAULT 0,
       PRIMARY KEY (user_id, activity_date),
       KEY idx_user_daily_activity_date (activity_date),
       CONSTRAINT fk_user_daily_activity_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
     ) ENGINE=InnoDB`,
  );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS user_wrong_questions (
       user_id BIGINT UNSIGNED NOT NULL,
       question_id BIGINT UNSIGNED NOT NULL,
       wrong_count INT UNSIGNED NOT NULL DEFAULT 0,
       last_wrong_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       resolved TINYINT NOT NULL DEFAULT 0,
       PRIMARY KEY (user_id, question_id),
       KEY idx_user_wrong_questions_review (user_id, resolved, last_wrong_at),
       CONSTRAINT fk_user_wrong_questions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
       CONSTRAINT fk_user_wrong_questions_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
     ) ENGINE=InnoDB`,
  );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS quests (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
       code VARCHAR(100) NOT NULL,
       title VARCHAR(150) NOT NULL,
       description VARCHAR(500) NOT NULL,
       period ENUM('weekly', 'monthly') NOT NULL,
       metric ENUM('lessons_completed', 'xp_earned', 'perfect_lessons', 'streak_days', 'review_correct') NOT NULL,
       target INT UNSIGNED NOT NULL,
       chest ENUM('bronze', 'silver', 'gold') NOT NULL,
       is_active TINYINT(1) NOT NULL DEFAULT 1,
       created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
       PRIMARY KEY (id),
       UNIQUE KEY uq_quests_code (code),
       KEY idx_quests_period_active (period, is_active)
     ) ENGINE=InnoDB`,
  );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS user_quests (
       user_id BIGINT UNSIGNED NOT NULL,
       quest_id BIGINT UNSIGNED NOT NULL,
       period_key VARCHAR(8) NOT NULL,
       progress INT UNSIGNED NOT NULL DEFAULT 0,
       completed_at TIMESTAMP NULL DEFAULT NULL,
       claimed_at TIMESTAMP NULL DEFAULT NULL,
       PRIMARY KEY (user_id, quest_id, period_key),
       KEY idx_user_quests_period (user_id, period_key),
       CONSTRAINT fk_user_quests_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
       CONSTRAINT fk_user_quests_quest FOREIGN KEY (quest_id) REFERENCES quests (id) ON DELETE CASCADE
     ) ENGINE=InnoDB`,
  );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS user_period_bonus (
       user_id BIGINT UNSIGNED NOT NULL,
       period ENUM('weekly', 'monthly') NOT NULL,
       period_key VARCHAR(8) NOT NULL,
       claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       PRIMARY KEY (user_id, period, period_key),
       CONSTRAINT fk_user_period_bonus_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
     ) ENGINE=InnoDB`,
  );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS user_purchases (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
       user_id BIGINT UNSIGNED NOT NULL,
       item_code VARCHAR(50) NOT NULL,
       cost_gems INT UNSIGNED NOT NULL,
       created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       PRIMARY KEY (id),
       KEY idx_user_purchases_user_created (user_id, created_at),
       CONSTRAINT fk_user_purchases_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
     ) ENGINE=InnoDB`,
  );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS admin_action_logs (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
       admin_id BIGINT UNSIGNED NOT NULL,
       target_user_id BIGINT UNSIGNED NOT NULL,
       action_type VARCHAR(50) NOT NULL,
       details_json JSON NOT NULL,
       created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       PRIMARY KEY (id),
       KEY idx_admin_action_logs_target_created (target_user_id, created_at),
       CONSTRAINT fk_admin_action_logs_admin FOREIGN KEY (admin_id) REFERENCES users (id) ON DELETE CASCADE,
       CONSTRAINT fk_admin_action_logs_target FOREIGN KEY (target_user_id) REFERENCES users (id) ON DELETE CASCADE
     ) ENGINE=InnoDB`,
  );
  for (const quest of defaultQuests) {
    await pool.execute(
      `INSERT IGNORE INTO quests (code, title, description, period, metric, target, chest, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      quest,
    );
  }
  await ensureIndex('user_stats', 'idx_user_stats_last_activity', 'last_activity_date');
}

module.exports = { pool, ensureSchema };
