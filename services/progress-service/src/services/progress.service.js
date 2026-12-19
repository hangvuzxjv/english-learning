const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const HEART_CAPACITY = 5;
const HEART_REGEN_SECONDS = 30 * 60;
const XP_REFILL_COST = 50;

function parseId(value, label) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw new AppError(400, `${label} must be a positive integer`);
  }
  return String(value);
}

function validateLessonResult(body) {
  const userId = parseId(body.user_id, 'user_id');
  const lessonId = parseId(body.lesson_id, 'lesson_id');
  if (!Number.isInteger(body.score) || body.score < 0 || body.score > 100) {
    throw new AppError(400, 'score must be an integer between 0 and 100');
  }
  if (!Number.isSafeInteger(body.wrong_count) || body.wrong_count < 0) {
    throw new AppError(400, 'wrong_count must be a non-negative integer');
  }
  return { userId, lessonId, score: body.score, wrongCount: body.wrong_count };
}

async function lockUserStats(connection, userId) {
  const [users] = await connection.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
  if (users.length === 0) {
    throw new AppError(404, 'User not found');
  }
  await connection.execute('INSERT IGNORE INTO user_stats (user_id) VALUES (?)', [userId]);
  const [rows] = await connection.execute(
    `SELECT xp, streak, hearts,
            DATE_FORMAT(last_activity_date, '%Y-%m-%d') AS last_activity_day,
            DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today,
            DATE_FORMAT(DATE_SUB(CURRENT_DATE, INTERVAL 1 DAY), '%Y-%m-%d') AS yesterday,
            GREATEST(TIMESTAMPDIFF(MINUTE, hearts_updated_at, CURRENT_TIMESTAMP), 0) DIV 30 AS regen_intervals,
            GREATEST(TIMESTAMPDIFF(SECOND, hearts_updated_at, CURRENT_TIMESTAMP), 0) AS elapsed_heart_seconds
     FROM user_stats
     WHERE user_id = ?
     FOR UPDATE`,
    [userId],
  );
  return rows[0];
}

async function refreshHearts(connection, userId, stats) {
  const oldHearts = Number(stats.hearts);
  const intervals = Number(stats.regen_intervals);
  const gained = Math.min(HEART_CAPACITY - oldHearts, intervals);
  const hearts = oldHearts + gained;

  if (gained > 0) {
    if (hearts === HEART_CAPACITY) {
      await connection.execute(
        'UPDATE user_stats SET hearts = ?, hearts_updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
        [hearts, userId],
      );
    } else {
      await connection.execute(
        `UPDATE user_stats
         SET hearts = ?, hearts_updated_at = TIMESTAMPADD(MINUTE, ?, hearts_updated_at)
         WHERE user_id = ?`,
        [hearts, gained * 30, userId],
      );
    }
  }

  const elapsedAfterRegen = Math.max(0, Number(stats.elapsed_heart_seconds) - gained * HEART_REGEN_SECONDS);
  const secondsUntilNextHeart = hearts >= HEART_CAPACITY
    ? 0
    : HEART_REGEN_SECONDS - (elapsedAfterRegen % HEART_REGEN_SECONDS);

  return {
    ...stats,
    hearts,
    seconds_until_next_heart: secondsUntilNextHeart,
  };
}

async function readStats(connection, userId, forUpdate) {
  const lockClause = forUpdate ? ' FOR UPDATE' : '';
  const [rows] = await connection.execute(
    `SELECT xp, streak, hearts, last_activity_date, hearts_updated_at,
            IF(hearts >= ?, 0,
              GREATEST(?, 0) - MOD(GREATEST(TIMESTAMPDIFF(SECOND, hearts_updated_at, CURRENT_TIMESTAMP), 0), ?)
            ) AS seconds_until_next_heart
     FROM user_stats
     WHERE user_id = ?${lockClause}`,
    [HEART_CAPACITY, HEART_REGEN_SECONDS, HEART_REGEN_SECONDS, userId],
  );
  const row = rows[0];
  if (!row) {
    throw new AppError(404, 'User stats not found');
  }
  return {
    xp: Number(row.xp),
    streak: Number(row.streak),
    hearts: Number(row.hearts),
    level: Math.floor(Number(row.xp) / 100) + 1,
    last_activity_date: row.last_activity_date,
    seconds_until_next_heart: Number(row.seconds_until_next_heart),
  };
}

async function getStatsWithRegeneration(userId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const stats = await lockUserStats(connection, userId);
    await refreshHearts(connection, userId, stats);
    const current = await readStats(connection, userId, false);
    await connection.commit();
    return current;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getMe(userId) {
  const stats = await getStatsWithRegeneration(userId);
  const [achievements] = await pool.execute(
    `SELECT achievements.id, achievements.name,
            COALESCE(NULLIF(achievements.title, ''), achievements.name) AS title,
            achievements.description,
            user_achievements.earned_at
     FROM user_achievements
     JOIN achievements ON achievements.id = user_achievements.achievement_id
     WHERE user_achievements.user_id = ?
     ORDER BY user_achievements.earned_at DESC`,
    [userId],
  );
  const [userRows] = await pool.execute('SELECT display_name AS name FROM users WHERE id = ?', [userId]);
  return { ...stats, name: userRows[0]?.name || '', achievements };
}

async function awardEligibleAchievements(connection, userId, lessonId, stats, wrongCount) {
  const eligibleNames = [];

  const [completedRows] = await connection.execute(
    'SELECT COUNT(*) AS total FROM user_progress WHERE user_id = ? AND is_completed = TRUE',
    [userId],
  );
  if (Number(completedRows[0].total) > 0) {
    eligibleNames.push('first_lesson');
  }
  if (stats.streak >= 3) {
    eligibleNames.push('streak_3');
  }
  if (stats.streak >= 7) {
    eligibleNames.push('streak_7');
  }
  if (stats.streak >= 14) {
    eligibleNames.push('streak_14');
  }
  if (stats.xp >= 100) {
    eligibleNames.push('xp_100');
  }
  if (stats.xp >= 500) {
    eligibleNames.push('xp_500');
  }
  if (wrongCount === 0) {
    eligibleNames.push('perfect_lesson');
  }

  const [unitRows] = await connection.execute(
    `SELECT lessons.unit_id, COUNT(*) AS total_lessons,
            SUM(CASE WHEN user_progress.is_completed = TRUE THEN 1 ELSE 0 END) AS completed_lessons
     FROM lessons
     LEFT JOIN user_progress
       ON user_progress.lesson_id = lessons.id AND user_progress.user_id = ?
     WHERE lessons.unit_id = (
       SELECT unit_id FROM lessons WHERE id = ?
     )
       AND lessons.is_published = TRUE
     GROUP BY lessons.unit_id`,
    [userId, lessonId],
  );
  if (
    unitRows.length > 0 &&
    Number(unitRows[0].total_lessons) > 0 &&
    Number(unitRows[0].total_lessons) === Number(unitRows[0].completed_lessons)
  ) {
    eligibleNames.push('unit_complete');
  }
  if (eligibleNames.length === 0) {
    return [];
  }

  const [achievements] = await connection.query(
    `SELECT id, name, COALESCE(NULLIF(title, ''), name) AS title, description FROM achievements
     WHERE name IN (${eligibleNames.map(() => '?').join(',')})`,
    eligibleNames,
  );
  const newlyEarned = [];
  for (const achievement of achievements) {
    const [result] = await connection.execute(
      'INSERT IGNORE INTO user_achievements (user_id, achievement_id) VALUES (?, ?)',
      [userId, achievement.id],
    );
    if (result.affectedRows > 0) {
      newlyEarned.push(achievement);
    }
  }
  return newlyEarned;
}

async function completeLesson(body) {
  const { userId, lessonId, score, wrongCount } = validateLessonResult(body);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [lessons] = await connection.execute('SELECT id FROM lessons WHERE id = ? LIMIT 1', [lessonId]);
    if (lessons.length === 0) {
      throw new AppError(404, 'Lesson not found');
    }

    const statsAtStart = await lockUserStats(connection, userId);
    const refreshedHearts = await refreshHearts(connection, userId, statsAtStart);
    const [progressRows] = await connection.execute(
      `SELECT score, attempt_count, is_completed, completed_at
       FROM user_progress
       WHERE user_id = ? AND lesson_id = ?
       FOR UPDATE`,
      [userId, lessonId],
    );
    const previous = progressRows[0];
    const previousBest = previous ? Number(previous.score) : 0;
    const isNewBest = !previous || score > previousBest;
    const isCompleted = Boolean(previous && previous.is_completed) || score >= 60;
    const xpEarned = isNewBest ? 10 + (wrongCount === 0 ? 5 : 0) : 0;

    if (previous) {
      await connection.execute(
        `UPDATE user_progress
         SET score = GREATEST(score, ?),
             attempt_count = attempt_count + 1,
             is_completed = IF(is_completed = TRUE OR ? >= 60, TRUE, FALSE),
             completed_at = IF(completed_at IS NULL AND ? >= 60, CURRENT_TIMESTAMP, completed_at)
         WHERE user_id = ? AND lesson_id = ?`,
        [score, score, score, userId, lessonId],
      );
    } else {
      await connection.execute(
        `INSERT INTO user_progress
           (user_id, lesson_id, score, attempt_count, is_completed, completed_at)
         VALUES (?, ?, ?, 1, ?, IF(? >= 60, CURRENT_TIMESTAMP, NULL))`,
        [userId, lessonId, score, score >= 60, score],
      );
    }

    const elapsedStreak = statsAtStart.last_activity_day;
    let streak = Number(statsAtStart.streak);
    if (elapsedStreak !== statsAtStart.today) {
      streak = elapsedStreak === statsAtStart.yesterday ? streak + 1 : 1;
    }
    const hearts = Math.max(0, refreshedHearts.hearts - wrongCount);
    const totalXp = Number(statsAtStart.xp) + xpEarned;
    await connection.execute(
      `UPDATE user_stats
       SET xp = ?, streak = ?, hearts = ?, last_activity_date = CURRENT_DATE,
           hearts_updated_at = IF(? > 0, CURRENT_TIMESTAMP, hearts_updated_at)
       WHERE user_id = ?`,
      [totalXp, streak, hearts, wrongCount, userId],
    );
    if (xpEarned > 0) {
      await connection.execute(
        'INSERT INTO xp_history (user_id, xp, source) VALUES (?, ?, ?)',
        [userId, xpEarned, 'lesson-completed'],
      );
    }

    const stats = {
      xp: totalXp,
      streak,
      hearts,
      level: Math.floor(totalXp / 100) + 1,
    };
    const newAchievements = isCompleted
      ? await awardEligibleAchievements(connection, userId, lessonId, stats, wrongCount)
      : [];
    const [progress] = await connection.execute(
      `SELECT score, attempt_count, is_completed, completed_at
       FROM user_progress
       WHERE user_id = ? AND lesson_id = ?`,
      [userId, lessonId],
    );

    await connection.commit();
    return {
      user_id: userId,
      lesson_id: lessonId,
      progress: progress[0],
      stats,
      xp_earned: xpEarned,
      new_achievements: newAchievements,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getInternalHearts(userId) {
  const stats = await getStatsWithRegeneration(userId);
  return {
    user_id: userId,
    hearts: stats.hearts,
    seconds_until_next_heart: stats.seconds_until_next_heart,
  };
}

async function refillHeart(userId, method) {
  if (method !== 'wait' && method !== 'xp') {
    throw new AppError(400, 'method must be wait or xp');
  }

  const connection = await pool.getConnection();
  let failureMessage = null;
  let failureData = null;
  let result;
  try {
    await connection.beginTransaction();
    const statsAtStart = await lockUserStats(connection, userId);
    await refreshHearts(connection, userId, statsAtStart);
    let stats = await readStats(connection, userId, false);

    if (method === 'wait') {
      await connection.commit();
      return { stats, xp_spent: 0 };
    }

    if (stats.hearts >= HEART_CAPACITY) {
      failureMessage = 'Hearts are already full';
      failureData = { stats };
    } else if (stats.xp < XP_REFILL_COST) {
      failureMessage = `At least ${XP_REFILL_COST} XP is required`;
      failureData = { stats };
    } else {
      await connection.execute(
        `UPDATE user_stats
         SET xp = xp - ?, hearts = hearts + 1, hearts_updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [XP_REFILL_COST, userId],
      );
      stats = await readStats(connection, userId, false);
    }

    await connection.commit();
    result = { stats, xp_spent: failureMessage ? 0 : XP_REFILL_COST };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  if (failureMessage) {
    throw new AppError(409, failureMessage, failureData);
  }
  return result;
}

function courseProgressRow(lessonRows) {
  const lessons = lessonRows.map((row) => ({
    id: row.lesson_id,
    title: row.lesson_title,
    order_index: Number(row.lesson_order_index),
    is_completed: Boolean(row.progress_completed),
    score: row.progress_score === null ? null : Number(row.progress_score),
    attempt_count: Number(row.attempt_count || 0),
    is_unlocked: false,
  }));
  return lessons;
}

async function getCourseProgress(userId, courseId) {
  const [courses] = await pool.execute(
    'SELECT id, title FROM courses WHERE id = ? AND is_published = TRUE LIMIT 1',
    [courseId],
  );
  if (courses.length === 0) {
    throw new AppError(404, 'Course not found');
  }
  const [users] = await pool.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
  if (users.length === 0) {
    throw new AppError(404, 'User not found');
  }

  const [rows] = await pool.execute(
    `SELECT units.id AS unit_id, units.title AS unit_title, units.order_index AS unit_order_index,
            lessons.id AS lesson_id, lessons.title AS lesson_title,
            lessons.order_index AS lesson_order_index,
            user_progress.is_completed AS progress_completed,
            user_progress.score AS progress_score,
            user_progress.attempt_count
     FROM units
     LEFT JOIN lessons
       ON lessons.unit_id = units.id AND lessons.is_published = TRUE
     LEFT JOIN user_progress
       ON user_progress.lesson_id = lessons.id AND user_progress.user_id = ?
     WHERE units.course_id = ? AND units.is_published = TRUE
     ORDER BY units.order_index ASC, units.id ASC, lessons.order_index ASC, lessons.id ASC`,
    [userId, courseId],
  );

  const units = [];
  const unitMap = new Map();
  let previousLessonCompleted = true;
  let totalLessons = 0;
  let completedLessons = 0;

  for (const row of rows) {
    let unit = unitMap.get(String(row.unit_id));
    if (!unit) {
      unit = {
        id: row.unit_id,
        title: row.unit_title,
        order_index: Number(row.unit_order_index),
        lessons: [],
        is_completed: false,
        completed_lessons: 0,
        total_lessons: 0,
        progress_percent: 0,
      };
      unitMap.set(String(row.unit_id), unit);
      units.push(unit);
    }
    if (row.lesson_id === null) {
      continue;
    }

    const lesson = courseProgressRow([row])[0];
    lesson.is_unlocked = previousLessonCompleted;
    previousLessonCompleted = lesson.is_completed;
    unit.lessons.push(lesson);
    unit.total_lessons += 1;
    totalLessons += 1;
    if (lesson.is_completed) {
      unit.completed_lessons += 1;
      completedLessons += 1;
    }
    unit.is_completed = unit.total_lessons > 0 && unit.completed_lessons === unit.total_lessons;
    unit.progress_percent = Math.round((unit.completed_lessons / unit.total_lessons) * 100);
  }

  return {
    course: courses[0],
    units,
    progress: {
      completed_lessons: completedLessons,
      total_lessons: totalLessons,
      progress_percent: totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100),
    },
  };
}

async function getLeaderboard(userId, period) {
  if (period !== 'week' && period !== 'all') {
    throw new AppError(400, 'period must be week or all');
  }

  let topQuery;
  let userQuery;
  let rankQuery;
  if (period === 'week') {
    const join = `LEFT JOIN xp_history
                    ON xp_history.user_id = users.id
                   AND xp_history.created_at >= DATE_SUB(CURRENT_DATE, INTERVAL WEEKDAY(CURRENT_DATE) DAY)`;
    topQuery = `SELECT users.id, users.display_name AS name, users.avatar,
                       COALESCE(SUM(xp_history.xp), 0) AS xp
                FROM users ${join}
                GROUP BY users.id, users.display_name, users.avatar
                ORDER BY xp DESC, users.id ASC
                LIMIT 20`;
    userQuery = `SELECT COALESCE(SUM(xp_history.xp), 0) AS xp
                 FROM users ${join}
                 WHERE users.id = ?
                 GROUP BY users.id`;
    rankQuery = `SELECT COUNT(*) + 1 AS user_rank FROM (
                   SELECT users.id, COALESCE(SUM(xp_history.xp), 0) AS xp
                   FROM users ${join}
                   GROUP BY users.id
                 ) AS ranked
                 WHERE ranked.xp > ? OR (ranked.xp = ? AND ranked.id < ?)`;
  } else {
    topQuery = `SELECT users.id, users.display_name AS name, users.avatar,
                       COALESCE(user_stats.xp, 0) AS xp
                FROM users
                LEFT JOIN user_stats ON user_stats.user_id = users.id
                ORDER BY xp DESC, users.id ASC
                LIMIT 20`;
    userQuery = `SELECT COALESCE(user_stats.xp, 0) AS xp
                 FROM users
                 LEFT JOIN user_stats ON user_stats.user_id = users.id
                 WHERE users.id = ?`;
    rankQuery = `SELECT COUNT(*) + 1 AS user_rank FROM (
                   SELECT users.id, COALESCE(user_stats.xp, 0) AS xp
                   FROM users
                   LEFT JOIN user_stats ON user_stats.user_id = users.id
                 ) AS ranked
                 WHERE ranked.xp > ? OR (ranked.xp = ? AND ranked.id < ?)`;
  }

  const [[top], [current]] = await Promise.all([
    pool.query(topQuery),
    pool.execute(userQuery, [userId]),
  ]);
  if (!current || current.length === 0) {
    throw new AppError(404, 'User not found');
  }
  const currentXp = Number(current[0].xp);
  const [rankRows] = await pool.execute(rankQuery, [currentXp, currentXp, userId]);
  rescaleXp(top);
  top.forEach((row, index) => {
    row.rank = index + 1;
  });
  return {
    period,
    top,
    current_user: { id: userId, xp: currentXp, rank: Number(rankRows[0].user_rank) },
  };
}

function rescaleXp(rows) {
  for (const row of rows) {
    row.xp = Number(row.xp);
  }
}

async function getAdminStats() {
  const [[users]] = await pool.query('SELECT COUNT(*) AS total_users FROM users');
  const [[xp]] = await pool.query('SELECT COALESCE(SUM(xp), 0) AS total_xp FROM user_stats');
  const [[completed]] = await pool.query(
    'SELECT COUNT(*) AS completed_lessons FROM user_progress WHERE is_completed = TRUE',
  );
  const [[active]] = await pool.query(
    `SELECT COUNT(*) AS active_users
     FROM user_stats
     WHERE last_activity_date >= DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY)`,
  );
  return {
    total_users: Number(users.total_users),
    completed_lessons: Number(completed.completed_lessons),
    active_users_7_days: Number(active.active_users),
    total_xp: Number(xp.total_xp),
  };
}

async function getAdminTimeseries(days) {
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw new AppError(400, 'days must be an integer between 1 and 90');
  }
  const [[databaseDate]] = await pool.query("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today");
  const startDate = new Date(`${databaseDate.today}T00:00:00.000Z`);
  startDate.setUTCDate(startDate.getUTCDate() - days + 1);
  const start = startDate.toISOString().slice(0, 10);
  const [newUsers] = await pool.execute(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COUNT(*) AS total
     FROM users
     WHERE created_at >= ?
     GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')`,
    [`${start} 00:00:00`],
  );
  const [completedLessons] = await pool.execute(
    `SELECT DATE_FORMAT(completed_at, '%Y-%m-%d') AS day, COUNT(*) AS total
     FROM user_progress
     WHERE is_completed = TRUE AND completed_at >= ?
     GROUP BY DATE_FORMAT(completed_at, '%Y-%m-%d')`,
    [`${start} 00:00:00`],
  );
  const [activeUsers] = await pool.execute(
    `SELECT DATE_FORMAT(completed_at, '%Y-%m-%d') AS day, COUNT(DISTINCT user_id) AS total
     FROM user_progress
     WHERE is_completed = TRUE AND completed_at >= ?
     GROUP BY DATE_FORMAT(completed_at, '%Y-%m-%d')`,
    [`${start} 00:00:00`],
  );
  const valuesByDay = new Map();
  for (const [rows, key] of [
    [newUsers, 'new_users'],
    [completedLessons, 'completed_lessons'],
    [activeUsers, 'active_users'],
  ]) {
    for (const row of rows) {
      const current = valuesByDay.get(row.day) || { date: row.day, new_users: 0, completed_lessons: 0, active_users: 0 };
      current[key] = Number(row.total);
      valuesByDay.set(row.day, current);
    }
  }
  const series = [];
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(startDate);
    date.setUTCDate(startDate.getUTCDate() + offset);
    const day = date.toISOString().slice(0, 10);
    series.push(valuesByDay.get(day) || { date: day, new_users: 0, completed_lessons: 0, active_users: 0 });
  }
  return series;
}

module.exports = {
  parseId,
  getMe,
  completeLesson,
  getInternalHearts,
  refillHeart,
  getCourseProgress,
  getLeaderboard,
  getAdminStats,
  getAdminTimeseries,
};
