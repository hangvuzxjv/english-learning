const { pool } = require('./db');

const defaultAchievements = [
  ['first_lesson', 'Bước khởi đầu', 'Hoàn thành bài học đầu tiên'],
  ['streak_3', 'Kiên trì 3 ngày', 'Học liên tiếp 3 ngày'],
  ['streak_7', 'Một tuần bền bỉ', 'Học liên tiếp 7 ngày'],
  ['xp_100', 'Ngôi sao 100 XP', 'Tích lũy 100 XP'],
  ['unit_complete', 'Chinh phục một chủ đề', 'Hoàn thành tất cả bài học trong một unit'],
  ['streak_14', 'Hai tuần bền bỉ', 'Học liên tiếp 14 ngày'],
  ['perfect_lesson', 'Không sai câu nào', 'Hoàn thành một bài học không sai câu nào'],
  ['xp_500', 'Ngôi sao 500 XP', 'Tích lũy 500 XP'],
];

async function seedAchievements() {
  for (const [name, title, description] of defaultAchievements) {
    await pool.execute(
      `INSERT INTO achievements (name, title, description) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description)`,
      [name, title, description],
    );
  }
}

module.exports = { seedAchievements };
