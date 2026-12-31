SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS english_learning
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
ALTER DATABASE english_learning CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE english_learning;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'learner',
  avatar VARCHAR(500) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_created_at (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS courses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(150) NOT NULL,
  language_code VARCHAR(10) NOT NULL,
  description TEXT,
  order_index INT UNSIGNED NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_courses_language_code (language_code),
  KEY idx_courses_published_order (is_published, order_index)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS units (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(150) NOT NULL,
  order_index INT UNSIGNED NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_units_course_order (course_id, order_index),
  CONSTRAINT fk_units_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lessons (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  unit_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(150) NOT NULL,
  order_index INT UNSIGNED NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_lessons_unit_order (unit_id, order_index),
  CONSTRAINT fk_lessons_unit FOREIGN KEY (unit_id) REFERENCES units (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS questions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  lesson_id BIGINT UNSIGNED NOT NULL,
  question_text TEXT NOT NULL,
  `type` VARCHAR(50) NOT NULL,
  explanation TEXT NULL,
  audio_text TEXT NULL,
  order_index INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_questions_lesson_order (lesson_id, order_index),
  CONSTRAINT fk_questions_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS question_options (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_id BIGINT UNSIGNED NOT NULL,
  option_text VARCHAR(500) NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  match_left VARCHAR(500) NULL,
  match_right VARCHAR(500) NULL,
  order_index INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_question_options_question_order (question_id, order_index),
  CONSTRAINT fk_question_options_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_progress (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  lesson_id BIGINT UNSIGNED NOT NULL,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  score INT UNSIGNED NOT NULL DEFAULT 0,
  attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_progress_user_lesson (user_id, lesson_id),
  KEY idx_user_progress_lesson (lesson_id),
  CONSTRAINT fk_user_progress_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_progress_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_stats (
  user_id BIGINT UNSIGNED NOT NULL,
  xp INT UNSIGNED NOT NULL DEFAULT 0,
  streak INT UNSIGNED NOT NULL DEFAULT 0,
  hearts SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  daily_goal_xp INT NOT NULL DEFAULT 20,
  gems INT UNSIGNED NOT NULL DEFAULT 0,
  gems_earned INT UNSIGNED NOT NULL DEFAULT 0,
  streak_freezes TINYINT UNSIGNED NOT NULL DEFAULT 0,
  hearts_updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_activity_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY idx_user_stats_last_activity (last_activity_date),
  CONSTRAINT fk_user_stats_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS question_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NOT NULL,
  is_correct TINYINT(1) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_question_attempts_question_created (question_id, created_at),
  KEY idx_question_attempts_user_created (user_id, created_at),
  CONSTRAINT fk_question_attempts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_question_attempts_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS xp_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  xp INT UNSIGNED NOT NULL,
  source VARCHAR(50) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_xp_history_created_user (created_at, user_id),
  CONSTRAINT fk_xp_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS achievements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  title VARCHAR(100) NULL,
  description VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_achievements_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id BIGINT UNSIGNED NOT NULL,
  achievement_id BIGINT UNSIGNED NOT NULL,
  earned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, achievement_id),
  KEY idx_user_achievements_achievement (achievement_id),
  CONSTRAINT fk_user_achievements_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_achievements_achievement FOREIGN KEY (achievement_id) REFERENCES achievements (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_daily_activity (
  user_id BIGINT UNSIGNED NOT NULL,
  activity_date DATE NOT NULL,
  xp_earned INT UNSIGNED NOT NULL DEFAULT 0,
  lessons_completed INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, activity_date),
  KEY idx_user_daily_activity_date (activity_date),
  CONSTRAINT fk_user_daily_activity_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_wrong_questions (
  user_id BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NOT NULL,
  wrong_count INT UNSIGNED NOT NULL DEFAULT 0,
  last_wrong_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, question_id),
  KEY idx_user_wrong_questions_review (user_id, resolved, last_wrong_at),
  CONSTRAINT fk_user_wrong_questions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_wrong_questions_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quests (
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
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_quests (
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
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_period_bonus (
  user_id BIGINT UNSIGNED NOT NULL,
  period ENUM('weekly', 'monthly') NOT NULL,
  period_key VARCHAR(8) NOT NULL,
  claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, period, period_key),
  CONSTRAINT fk_user_period_bonus_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_purchases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  item_code VARCHAR(50) NOT NULL,
  cost_gems INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user_purchases_user_created (user_id, created_at),
  CONSTRAINT fk_user_purchases_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_action_logs (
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
) ENGINE=InnoDB;

INSERT IGNORE INTO quests (code, title, description, period, metric, target, chest, is_active) VALUES
  ('weekly_lessons_5', 'Học 5 bài', 'Hoàn thành 5 bài học trong tuần này.', 'weekly', 'lessons_completed', 5, 'bronze', 1),
  ('weekly_xp_100', 'Kiếm 100 XP', 'Kiếm tổng cộng 100 XP trong tuần này.', 'weekly', 'xp_earned', 100, 'silver', 1),
  ('weekly_perfect_2', 'Hai bài hoàn hảo', 'Hoàn thành 2 bài học đạt điểm tối đa trong tuần này.', 'weekly', 'perfect_lessons', 2, 'gold', 1),
  ('weekly_review_15', 'Ôn đúng 15 câu', 'Trả lời đúng 15 câu hỏi ôn tập trong tuần này.', 'weekly', 'review_correct', 15, 'gold', 1),
  ('monthly_lessons_20', 'Học 20 bài', 'Hoàn thành 20 bài học trong tháng này.', 'monthly', 'lessons_completed', 20, 'bronze', 1),
  ('monthly_xp_500', 'Kiếm 500 XP', 'Kiếm tổng cộng 500 XP trong tháng này.', 'monthly', 'xp_earned', 500, 'silver', 1),
  ('monthly_streak_15', 'Streak 15 ngày', 'Duy trì chuỗi học liên tục 15 ngày.', 'monthly', 'streak_days', 15, 'gold', 1),
  ('monthly_perfect_8', 'Tám bài hoàn hảo', 'Hoàn thành 8 bài học đạt điểm tối đa trong tháng này.', 'monthly', 'perfect_lessons', 8, 'gold', 1);
