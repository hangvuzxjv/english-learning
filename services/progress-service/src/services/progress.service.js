const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { randomInt } = require('crypto');

const HEART_CAPACITY = 5;
const HEART_REGEN_SECONDS = 30 * 60;
const XP_REFILL_COST = 50;
const QUEST_PERIODS = ['weekly', 'monthly'];
const QUEST_METRICS = ['lessons_completed', 'xp_earned', 'perfect_lessons', 'streak_days', 'review_correct'];
const QUEST_CHESTS = ['bronze', 'silver', 'gold'];
const HCMC_DATE_SQL = "DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR))";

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

function getHcmcDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

function getPeriodKey(period, date = new Date()) {
  const parts = getHcmcDateParts(date);
  const localDate = `${parts.year}-${parts.month}-${parts.day}`;
  if (period === 'monthly') return localDate.slice(0, 7);
  const isoDate = new Date(`${localDate}T00:00:00.000Z`);
  const weekday = isoDate.getUTCDay() || 7;
  isoDate.setUTCDate(isoDate.getUTCDate() + 4 - weekday);
  const isoYear = isoDate.getUTCFullYear();
  const firstDay = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil((((isoDate - firstDay) / 86400000) + 1) / 7);
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

function getPeriodSecondsRemaining(period, date = new Date()) {
  const parts = getHcmcDateParts(date);
  const localMidnightUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) - 7 * 60 * 60 * 1000;
  const next = new Date(localMidnightUtc);
  if (period === 'weekly') {
    const weekday = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day))).getUTCDay();
    next.setUTCDate(next.getUTCDate() + (weekday === 1 ? 7 : (8 - weekday) % 7));
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1, 1);
  }
  return Math.max(0, Math.ceil((next.getTime() - date.getTime()) / 1000));
}

function getNextStreak(statsAtStart) {
  let streak = Number(statsAtStart.streak);
  let usedFreeze = false;
  if (statsAtStart.last_activity_day !== statsAtStart.today) {
    if (statsAtStart.last_activity_day === statsAtStart.yesterday) {
      streak += 1;
    } else if (statsAtStart.last_activity_day === statsAtStart.day_before_yesterday && Number(statsAtStart.streak_freezes) > 0) {
      streak += 1;
      usedFreeze = true;
    } else {
      streak = 1;
    }
  }
  return { streak, usedFreeze };
}

async function recordDailyActivity(connection, userId, xpEarned, lessonsCompleted = 0) {
  await connection.execute(
    `INSERT INTO user_daily_activity (user_id, activity_date, xp_earned, lessons_completed)
     VALUES (?, ${HCMC_DATE_SQL}, ?, ?)
     ON DUPLICATE KEY UPDATE
       xp_earned = xp_earned + VALUES(xp_earned),
       lessons_completed = lessons_completed + VALUES(lessons_completed)`,
    [userId, xpEarned, lessonsCompleted],
  );
}

async function applyActivity(
  connection,
  userId,
  statsAtStart,
  xpEarned,
  source,
  lessonsCompleted = 0,
  hearts,
  wrongCount = 0,
) {
  const { streak, usedFreeze } = getNextStreak(statsAtStart);
  const totalXp = Number(statsAtStart.xp) + xpEarned;
  if (hearts === undefined) {
    await connection.execute(
      `UPDATE user_stats
       SET xp = ?, streak = ?, streak_freezes = streak_freezes - ?,
           last_activity_date = ${HCMC_DATE_SQL}
       WHERE user_id = ?`,
      [totalXp, streak, Number(usedFreeze), userId],
    );
  } else {
    await connection.execute(
      `UPDATE user_stats
       SET xp = ?, streak = ?, streak_freezes = streak_freezes - ?, hearts = ?,
           last_activity_date = ${HCMC_DATE_SQL},
           hearts_updated_at = IF(? > 0, CURRENT_TIMESTAMP, hearts_updated_at)
       WHERE user_id = ?`,
      [totalXp, streak, Number(usedFreeze), hearts, wrongCount, userId],
    );
  }
  if (xpEarned > 0) {
    await connection.execute(
      'INSERT INTO xp_history (user_id, xp, source) VALUES (?, ?, ?)',
      [userId, xpEarned, source],
    );
  }
  await recordDailyActivity(connection, userId, xpEarned, lessonsCompleted);
  return {
    xp: totalXp,
    streak,
    hearts: hearts === undefined ? Number(statsAtStart.hearts) : hearts,
    streak_freezes: Number(statsAtStart.streak_freezes) - Number(usedFreeze),
  };
}

async function lockUserStats(connection, userId) {
  const [users] = await connection.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
  if (users.length === 0) {
    throw new AppError(404, 'User not found');
  }
  await connection.execute('INSERT IGNORE INTO user_stats (user_id) VALUES (?)', [userId]);
  const [rows] = await connection.execute(
    `SELECT xp, streak, hearts, gems, streak_freezes,
            DATE_FORMAT(last_activity_date, '%Y-%m-%d') AS last_activity_day,
            DATE_FORMAT(${HCMC_DATE_SQL}, '%Y-%m-%d') AS today,
            DATE_FORMAT(DATE_SUB(${HCMC_DATE_SQL}, INTERVAL 1 DAY), '%Y-%m-%d') AS yesterday,
            DATE_FORMAT(DATE_SUB(${HCMC_DATE_SQL}, INTERVAL 2 DAY), '%Y-%m-%d') AS day_before_yesterday,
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
  const gained = Math.min(Math.max(HEART_CAPACITY - oldHearts, 0), intervals);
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
    `SELECT xp, streak, hearts, gems, streak_freezes, last_activity_date, hearts_updated_at,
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
    gems: Number(row.gems),
    streak_freezes: Number(row.streak_freezes),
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

async function updateQuestProgress(connection, userId, increments, streak) {
  for (const period of QUEST_PERIODS) {
    const periodKey = getPeriodKey(period);
    const [quests] = await connection.execute(
      'SELECT id, metric, target FROM quests WHERE period = ? AND is_active = 1',
      [period],
    );
    for (const quest of quests) {
      const increment = Number(increments[quest.metric] || 0);
      if (increment <= 0 && quest.metric !== 'streak_days') continue;

      await connection.execute(
        'INSERT IGNORE INTO user_quests (user_id, quest_id, period_key) VALUES (?, ?, ?)',
        [userId, quest.id, periodKey],
      );
      const [[current]] = await connection.execute(
        `SELECT progress, completed_at FROM user_quests
         WHERE user_id = ? AND quest_id = ? AND period_key = ? FOR UPDATE`,
        [userId, quest.id, periodKey],
      );
      const nextProgress = quest.metric === 'streak_days'
        ? (current.completed_at ? Number(quest.target) : Math.min(Number(quest.target), streak))
        : Math.min(Number(quest.target), Number(current.progress) + increment);
      const complete = nextProgress >= Number(quest.target);
      await connection.execute(
        `UPDATE user_quests
         SET progress = ?, completed_at = IF(? = 1, COALESCE(completed_at, CURRENT_TIMESTAMP), completed_at)
         WHERE user_id = ? AND quest_id = ? AND period_key = ?`,
        [nextProgress, Number(complete), userId, quest.id, periodKey],
      );
    }
  }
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

    const hearts = Math.max(0, refreshedHearts.hearts - wrongCount);
    const newlyCompleted = score >= 60 && !Boolean(previous && previous.is_completed);
    const activityStats = await applyActivity(
      connection,
      userId,
      statsAtStart,
      xpEarned,
      'lesson-completed',
      newlyCompleted ? 1 : 0,
      hearts,
      wrongCount,
    );
    if (newlyCompleted) {
      await connection.execute(
        'UPDATE user_stats SET gems = gems + 5, gems_earned = gems_earned + 5 WHERE user_id = ?',
        [userId],
      );
    }
    const newActivityDay = statsAtStart.last_activity_day !== statsAtStart.today;
    await updateQuestProgress(connection, userId, {
      lessons_completed: newlyCompleted ? 1 : 0,
      xp_earned: xpEarned,
      perfect_lessons: newlyCompleted && score === 100 ? 1 : 0,
      streak_days: newActivityDay ? 1 : 0,
    }, activityStats.streak);
    const totalXp = activityStats.xp;
    const streak = activityStats.streak;

    const stats = {
      xp: totalXp,
      streak,
      hearts,
      gems: Number(statsAtStart.gems) + (newlyCompleted ? 5 : 0),
      streak_freezes: activityStats.streak_freezes,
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

function validateReviewResult(body) {
  const userId = parseId(body.user_id, 'user_id');
  if (!Number.isSafeInteger(body.correct_count) || body.correct_count < 0) {
    throw new AppError(400, 'correct_count must be a non-negative integer');
  }
  return { userId, correctCount: body.correct_count };
}

async function completeReview(body) {
  const { userId, correctCount } = validateReviewResult(body);
  const xpEarned = Math.min(correctCount * 2, 20);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const statsAtStart = await lockUserStats(connection, userId);
    const activityStats = await applyActivity(
      connection,
      userId,
      statsAtStart,
      xpEarned,
      'review-completed',
    );
    const newActivityDay = statsAtStart.last_activity_day !== statsAtStart.today;
    await updateQuestProgress(connection, userId, {
      xp_earned: xpEarned,
      review_correct: correctCount,
      streak_days: newActivityDay ? 1 : 0,
    }, activityStats.streak);
    await connection.commit();
    return {
      user_id: userId,
      stats: {
        xp: activityStats.xp,
        streak: activityStats.streak,
        gems: Number(statsAtStart.gems),
        streak_freezes: activityStats.streak_freezes,
        level: Math.floor(activityStats.xp / 100) + 1,
      },
      xp_earned: xpEarned,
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
  const [[userRows], [xpRows], [gemRows], [progressRows], [activeRows], [questChestRows], [bonusChestRows]] = await Promise.all([
    pool.query('SELECT COUNT(*) AS total_users FROM users'),
    pool.query('SELECT COALESCE(SUM(xp), 0) AS total_xp FROM user_stats'),
    pool.query('SELECT COALESCE(SUM(gems_earned), 0) AS gems_distributed FROM user_stats'),
    pool.query(
      `SELECT COUNT(*) AS total_attempted,
              COALESCE(SUM(is_completed = TRUE), 0) AS completed_lessons
       FROM user_progress`,
    ),
    pool.query(
    `SELECT COUNT(*) AS active_users
     FROM user_stats
     WHERE last_activity_date >= DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY)`,
    ),
    pool.query(
      'SELECT COUNT(*) AS total FROM user_quests WHERE claimed_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)',
    ),
    pool.query(
      'SELECT COUNT(*) AS total FROM user_period_bonus WHERE claimed_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)',
    ),
  ]);
  const users = userRows[0];
  const xp = xpRows[0];
  const gems = gemRows[0];
  const progress = progressRows[0];
  const active = activeRows[0];
  const questChests = questChestRows[0];
  const bonusChests = bonusChestRows[0];
  const [recentLessons] = await pool.query(
    `SELECT 'lesson_completed' AS type, users.id AS user_id, users.display_name AS user_name,
            lessons.title AS subject, user_progress.completed_at AS occurred_at
     FROM user_progress
     JOIN users ON users.id = user_progress.user_id
     JOIN lessons ON lessons.id = user_progress.lesson_id
     WHERE user_progress.is_completed = TRUE AND user_progress.completed_at IS NOT NULL
     ORDER BY user_progress.completed_at DESC
     LIMIT 6`,
  );
  const [recentAchievements] = await pool.query(
    `SELECT 'achievement_unlocked' AS type, users.id AS user_id, users.display_name AS user_name,
            COALESCE(NULLIF(achievements.title, ''), achievements.name) AS subject,
            user_achievements.earned_at AS occurred_at
     FROM user_achievements
     JOIN users ON users.id = user_achievements.user_id
     JOIN achievements ON achievements.id = user_achievements.achievement_id
     ORDER BY user_achievements.earned_at DESC
     LIMIT 6`,
  );
  const [recentUsers] = await pool.query(
    `SELECT 'new_user' AS type, users.id AS user_id, users.display_name AS user_name,
            users.created_at AS occurred_at
     FROM users
     ORDER BY users.created_at DESC
     LIMIT 6`,
  );
  const recentActivity = [...recentLessons, ...recentAchievements, ...recentUsers]
    .map((item) => ({
      ...item,
      summary: item.type === 'lesson_completed'
        ? `hoàn thành bài ${item.subject}`
        : item.type === 'achievement_unlocked'
          ? `đạt thành tựu ${item.subject}`
          : 'vừa tham gia English Learning',
    }))
    .sort((left, right) => new Date(right.occurred_at) - new Date(left.occurred_at))
    .slice(0, 10);
  return {
    total_users: Number(users.total_users),
    completed_lessons: Number(progress.completed_lessons),
    active_users_7_days: Number(active.active_users),
    total_xp: Number(xp.total_xp),
    gems_distributed: Number(gems.gems_distributed),
    lesson_completion_rate: Number(progress.total_attempted)
      ? Math.round((Number(progress.completed_lessons) / Number(progress.total_attempted)) * 1000) / 10
      : 0,
    chests_opened_7_days: Number(questChests.total) + Number(bonusChests.total),
    recent_activity: recentActivity,
  };
}

async function getUserOverview(userIdValue) {
  const userId = parseId(userIdValue, 'User id');
  const [users] = await pool.execute(
    `SELECT id, email, display_name AS name, avatar, role, is_active, created_at
     FROM users WHERE id = ? LIMIT 1`,
    [userId],
  );
  if (!users.length) throw new AppError(404, 'User not found');
  const [stats, [achievements], [units], [activity], weekly, monthly] = await Promise.all([
    getStatsWithRegeneration(userId),
    pool.execute(
      `SELECT achievements.id, achievements.name,
              COALESCE(NULLIF(achievements.title, ''), achievements.name) AS title,
              achievements.description, user_achievements.earned_at
       FROM user_achievements
       JOIN achievements ON achievements.id = user_achievements.achievement_id
       WHERE user_achievements.user_id = ?
       ORDER BY user_achievements.earned_at DESC`,
      [userId],
    ),
    pool.execute(
      `SELECT courses.id AS course_id, courses.title AS course_title,
              courses.order_index AS course_order_index,
              units.id AS unit_id, units.title AS unit_title, units.order_index AS unit_order_index,
              COUNT(lessons.id) AS lessons_total,
              COALESCE(SUM(CASE WHEN user_progress.is_completed = TRUE THEN 1 ELSE 0 END), 0) AS lessons_completed
       FROM courses
       JOIN units ON units.course_id = courses.id
       LEFT JOIN lessons ON lessons.unit_id = units.id
       LEFT JOIN user_progress
         ON user_progress.lesson_id = lessons.id AND user_progress.user_id = ?
       GROUP BY courses.id, courses.title, courses.order_index,
                units.id, units.title, units.order_index
       ORDER BY courses.order_index, units.order_index, units.id`,
      [userId],
    ),
    pool.execute(
      `SELECT DATE_FORMAT(activity_date, '%Y-%m-%d') AS date, xp_earned, lessons_completed
       FROM user_daily_activity
       WHERE user_id = ? AND activity_date >= DATE_SUB(${HCMC_DATE_SQL}, INTERVAL 29 DAY)
       ORDER BY activity_date`,
      [userId],
    ),
    getMyQuests(userId, 'weekly'),
    getMyQuests(userId, 'monthly'),
  ]);
  return {
    user: {
      ...users[0],
      is_active: Boolean(users[0].is_active),
    },
    stats,
    achievements,
    units: units.map((unit) => ({
      ...unit,
      lessons_total: Number(unit.lessons_total),
      lessons_completed: Number(unit.lessons_completed),
    })),
    activity: activity.map((day) => ({
      ...day,
      xp_earned: Number(day.xp_earned),
      lessons_completed: Number(day.lessons_completed),
    })),
    quests: [
      ...weekly.quests.map((quest) => ({ ...quest, period_key: weekly.period_key })),
      ...monthly.quests.map((quest) => ({ ...quest, period_key: monthly.period_key })),
    ],
  };
}

async function grantUserRewards(adminIdValue, userIdValue, body) {
  const adminId = parseId(adminIdValue, 'Admin id');
  const userId = parseId(userIdValue, 'User id');
  const amounts = {};
  for (const field of ['xp', 'gems', 'hearts']) {
    const value = body[field] === undefined ? 0 : body[field];
    if (!Number.isSafeInteger(value) || value < 0 || value > 1000) {
      throw new AppError(400, `${field} must be an integer between 0 and 1000`);
    }
    amounts[field] = value;
  }
  if (!amounts.xp && !amounts.gems && !amounts.hearts) {
    throw new AppError(400, 'Provide at least one positive reward amount');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const before = await lockUserStats(connection, userId);
    const uintMax = 4294967295;
    if (
      Number(before.xp) + amounts.xp > uintMax
      || Number(before.gems) + amounts.gems > uintMax
      || Number(before.hearts) + amounts.hearts > 65535
    ) {
      throw new AppError(400, 'Reward would exceed the account balance limit');
    }
    await connection.execute(
      `UPDATE user_stats
       SET xp = xp + ?, gems = gems + ?, gems_earned = gems_earned + ?,
           hearts = hearts + ?, hearts_updated_at = IF(? > 0, CURRENT_TIMESTAMP, hearts_updated_at)
       WHERE user_id = ?`,
      [amounts.xp, amounts.gems, amounts.gems, amounts.hearts, amounts.hearts, userId],
    );
    if (amounts.xp > 0) {
      await connection.execute(
        'INSERT INTO xp_history (user_id, xp, source) VALUES (?, ?, ?)',
        [userId, amounts.xp, 'admin_grant'],
      );
    }
    await connection.execute(
      `INSERT INTO admin_action_logs (admin_id, target_user_id, action_type, details_json)
       VALUES (?, ?, 'grant_rewards', ?)`,
      [adminId, userId, JSON.stringify(amounts)],
    );
    const stats = await readStats(connection, userId, false);
    await connection.commit();
    return { user_id: userId, granted: amounts, stats };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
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

async function getDailyProgress(userId) {
  const [rows] = await pool.execute(
    `SELECT user_stats.daily_goal_xp AS goal, user_stats.streak,
            COALESCE(user_daily_activity.xp_earned, 0) AS xp_today
     FROM user_stats
     LEFT JOIN user_daily_activity
       ON user_daily_activity.user_id = user_stats.user_id
      AND user_daily_activity.activity_date = ${HCMC_DATE_SQL}
     WHERE user_stats.user_id = ?`,
    [userId],
  );
  if (rows.length === 0) {
    throw new AppError(404, 'User stats not found');
  }
  const goal = Number(rows[0].goal);
  const xpToday = Number(rows[0].xp_today);
  return {
    goal,
    xp_today: xpToday,
    percent: Math.min(100, Math.round((xpToday / goal) * 100)),
    completed: xpToday >= goal,
    streak: Number(rows[0].streak),
  };
}

async function setDailyGoal(userId, dailyGoalXp) {
  if (![10, 20, 30, 50].includes(dailyGoalXp)) {
    throw new AppError(400, 'daily_goal_xp must be one of 10, 20, 30, or 50');
  }
  const [result] = await pool.execute(
    'UPDATE user_stats SET daily_goal_xp = ? WHERE user_id = ?',
    [dailyGoalXp, userId],
  );
  if (result.affectedRows === 0) {
    const [rows] = await pool.execute('SELECT user_id FROM user_stats WHERE user_id = ?', [userId]);
    if (rows.length === 0) {
      throw new AppError(404, 'User stats not found');
    }
  }
  return { goal: dailyGoalXp };
}

async function getMonthlyActivity(userId, month) {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new AppError(400, 'month must use YYYY-MM format');
  }
  const year = Number(month.slice(0, 4));
  if (year < 1000 || year > 9998) {
    throw new AppError(400, 'month year must be between 1000 and 9998');
  }
  const start = `${month}-01`;
  const nextMonthDate = new Date(`${start}T00:00:00.000Z`);
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
  const end = nextMonthDate.toISOString().slice(0, 10);
  const [[stats]] = await pool.execute(
    `SELECT COALESCE(user_stats.streak, 0) AS streak
     FROM users
     LEFT JOIN user_stats ON user_stats.user_id = users.id
     WHERE users.id = ?`,
    [userId],
  );
  if (!stats) {
    throw new AppError(404, 'User not found');
  }
  const [rows] = await pool.execute(
    `SELECT DATE_FORMAT(activity_date, '%Y-%m-%d') AS date, xp_earned
     FROM user_daily_activity
     WHERE user_id = ? AND activity_date >= ? AND activity_date < ?
     ORDER BY activity_date ASC`,
    [userId, start, end],
  );
  return {
    month,
    activities: rows.map((row) => ({ date: row.date, xp_earned: Number(row.xp_earned) })),
    current_streak: Number(stats.streak),
  };
}

function validatePeriod(period) {
  if (!QUEST_PERIODS.includes(period)) {
    throw new AppError(400, 'period must be weekly or monthly');
  }
  return period;
}

function validatePeriodKey(value, period) {
  const weeklyPattern = /^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/;
  const monthlyPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
  const pattern = period === 'weekly'
    ? weeklyPattern
    : period === 'monthly'
      ? monthlyPattern
      : /^(?:\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])|\d{4}-(?:0[1-9]|1[0-2]))$/;
  if (typeof value !== 'string' || !pattern.test(value)) {
    const format = period === 'weekly' ? 'YYYY-Www' : period === 'monthly' ? 'YYYY-MM' : 'YYYY-Www or YYYY-MM';
    throw new AppError(400, `period_key must use ${format} format`);
  }
  return value;
}

async function getMyQuests(userId, requestedPeriod) {
  const period = validatePeriod(requestedPeriod || 'weekly');
  const periodKey = getPeriodKey(period);
  const [quests] = await pool.execute(
    `SELECT quests.id, quests.code, quests.title, quests.description, quests.period,
            quests.metric, quests.target, quests.chest,
            COALESCE(user_quests.progress, 0) AS progress,
            user_quests.completed_at, user_quests.claimed_at,
            CASE
              WHEN user_quests.claimed_at IS NOT NULL THEN 'claimed'
              WHEN user_quests.completed_at IS NOT NULL THEN 'completed'
              ELSE 'in_progress'
            END AS status
     FROM quests
     LEFT JOIN user_quests
       ON user_quests.quest_id = quests.id
      AND user_quests.user_id = ?
      AND user_quests.period_key = ?
     WHERE quests.period = ? AND quests.is_active = 1
     ORDER BY quests.id ASC`,
    [userId, periodKey, period],
  );
  const [[bonus]] = await pool.execute(
    `SELECT COUNT(quests.id) AS total,
            SUM(CASE WHEN user_quests.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS completed,
            user_period_bonus.claimed_at
     FROM quests
     LEFT JOIN user_quests
       ON user_quests.quest_id = quests.id
      AND user_quests.user_id = ?
      AND user_quests.period_key = ?
     LEFT JOIN user_period_bonus
       ON user_period_bonus.user_id = ?
      AND user_period_bonus.period = quests.period
      AND user_period_bonus.period_key = ?
     WHERE quests.period = ? AND quests.is_active = 1
     GROUP BY user_period_bonus.claimed_at`,
    [userId, periodKey, userId, periodKey, period],
  );
  return {
    period,
    period_key: periodKey,
    seconds_remaining: getPeriodSecondsRemaining(period),
    quests: quests.map((quest) => ({
      ...quest,
      target: Number(quest.target),
      progress: Number(quest.progress),
      status: quest.status,
    })),
    bonus_chest: {
      chest: 'gold',
      eligible: Number(bonus?.total || 0) > 0 && Number(bonus?.completed || 0) === Number(bonus?.total || 0),
      claimed_at: bonus?.claimed_at || null,
      status: bonus?.claimed_at ? 'claimed' : (
        Number(bonus?.total || 0) > 0 && Number(bonus?.completed || 0) === Number(bonus?.total || 0)
          ? 'completed'
          : 'in_progress'
      ),
    },
  };
}

function weightedReward(chest, stats) {
  const pool = chest === 'bronze'
    ? [
      { kind: 'gems', weight: 50, min: 10, max: 20 },
      { kind: 'xp', weight: 50, min: 10, max: 20 },
    ]
    : chest === 'silver'
      ? [
        { kind: 'gems', weight: 40, min: 25, max: 50 },
        { kind: 'xp', weight: 40, min: 25, max: 50 },
        ...(Number(stats.hearts) < HEART_CAPACITY ? [{ kind: 'hearts', weight: 20, min: 1, max: 1 }] : []),
      ]
      : [
        { kind: 'gems', weight: 30, min: 60, max: 100 },
        { kind: 'xp', weight: 30, min: 60, max: 100 },
        ...(Number(stats.hearts) < HEART_CAPACITY ? [{ kind: 'hearts', weight: 30, min: 3, max: 3 }] : []),
        ...(Number(stats.streak_freezes) < 2 ? [{ kind: 'streak_freeze', weight: 10, min: 1, max: 1 }] : []),
      ];
  const totalWeight = pool.reduce((total, item) => total + item.weight, 0);
  let draw = randomInt(totalWeight);
  const selected = pool.find((item) => {
    draw -= item.weight;
    return draw < 0;
  });
  const amount = randomInt(selected.min, selected.max + 1);
  return { type: selected.kind, amount };
}

async function creditReward(connection, userId, stats, reward) {
  if (reward.type === 'gems') {
    await connection.execute(
      'UPDATE user_stats SET gems = gems + ?, gems_earned = gems_earned + ? WHERE user_id = ?',
      [reward.amount, reward.amount, userId],
    );
  } else if (reward.type === 'xp') {
    await connection.execute('UPDATE user_stats SET xp = xp + ? WHERE user_id = ?', [reward.amount, userId]);
    await connection.execute(
      'INSERT INTO xp_history (user_id, xp, source) VALUES (?, ?, ?)',
      [userId, reward.amount, 'quest-chest'],
    );
    await recordDailyActivity(connection, userId, reward.amount);
    await updateQuestProgress(connection, userId, { xp_earned: reward.amount }, Number(stats.streak));
  } else if (reward.type === 'hearts') {
    const hearts = Math.min(HEART_CAPACITY, Number(stats.hearts) + reward.amount);
    reward.amount = hearts - Number(stats.hearts);
    await connection.execute(
      `UPDATE user_stats
       SET hearts = ?, hearts_updated_at = IF(? > 0, CURRENT_TIMESTAMP, hearts_updated_at)
       WHERE user_id = ?`,
      [hearts, reward.amount, userId],
    );
  } else {
    await connection.execute('UPDATE user_stats SET streak_freezes = streak_freezes + ? WHERE user_id = ?', [reward.amount, userId]);
  }
}

async function claimQuest(userId, questIdValue, requestedPeriod, periodKeyValue) {
  const requested = requestedPeriod ? validatePeriod(requestedPeriod) : null;
  const questId = parseId(questIdValue, 'Quest id');
  const periodKey = validatePeriodKey(periodKeyValue, requested);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const stats = await lockUserStats(connection, userId);
    const [rows] = await connection.execute(
      `SELECT quests.chest, quests.period, user_quests.progress, user_quests.completed_at, user_quests.claimed_at
       FROM quests
       JOIN user_quests ON user_quests.quest_id = quests.id
       WHERE quests.id = ? AND user_quests.user_id = ? AND user_quests.period_key = ?
       FOR UPDATE`,
      [questId, userId, periodKey],
    );
    if (rows.length === 0) {
      throw new AppError(404, 'Không tìm thấy nhiệm vụ trong kỳ này.');
    }
    const period = validatePeriod(rows[0].period);
    validatePeriodKey(periodKey, period);
    if (requested && requested !== period) {
      throw new AppError(400, 'period_key không khớp với kỳ của nhiệm vụ.');
    }
    if (!rows[0].completed_at) {
      throw new AppError(409, 'Bạn chưa hoàn thành nhiệm vụ này.');
    }
    if (rows[0].claimed_at) {
      throw new AppError(409, 'Bạn đã nhận rương nhiệm vụ này rồi.');
    }
    const reward = weightedReward(rows[0].chest, stats);
    await creditReward(connection, userId, stats, reward);
    await connection.execute(
      'UPDATE user_quests SET claimed_at = CURRENT_TIMESTAMP WHERE user_id = ? AND quest_id = ? AND period_key = ?',
      [userId, questId, periodKey],
    );
    const updatedStats = await readStats(connection, userId, false);
    await connection.commit();
    return { quest_id: questId, period, period_key: periodKey, reward, stats: updatedStats };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function claimPeriodBonus(userId, requestedPeriod) {
  const period = validatePeriod(requestedPeriod);
  const periodKey = getPeriodKey(period);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const stats = await lockUserStats(connection, userId);
    const [[eligibility]] = await connection.execute(
      `SELECT COUNT(quests.id) AS total,
              SUM(CASE WHEN user_quests.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS completed
       FROM quests
       LEFT JOIN user_quests
         ON user_quests.quest_id = quests.id
        AND user_quests.user_id = ?
        AND user_quests.period_key = ?
       WHERE quests.period = ? AND quests.is_active = 1`,
      [userId, periodKey, period],
    );
    if (Number(eligibility.total) === 0 || Number(eligibility.completed) !== Number(eligibility.total)) {
      throw new AppError(409, 'Hoàn thành tất cả nhiệm vụ trong kỳ để mở rương vàng.');
    }
    const [claimed] = await connection.execute(
      'SELECT claimed_at FROM user_period_bonus WHERE user_id = ? AND period = ? AND period_key = ? FOR UPDATE',
      [userId, period, periodKey],
    );
    if (claimed.length > 0) {
      throw new AppError(409, 'Bạn đã nhận rương thưởng của kỳ này rồi.');
    }
    const reward = weightedReward('gold', stats);
    await creditReward(connection, userId, stats, reward);
    await connection.execute(
      'INSERT INTO user_period_bonus (user_id, period, period_key) VALUES (?, ?, ?)',
      [userId, period, periodKey],
    );
    const updatedStats = await readStats(connection, userId, false);
    await connection.commit();
    return { period, period_key: periodKey, reward, stats: updatedStats };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

const SHOP_ITEMS = [
  { code: 'heart', title: 'Thêm 1 trái tim', description: 'Hồi thêm một lượt học.', cost_gems: 20 },
  { code: 'heart_full', title: 'Đầy tim', description: 'Hồi đầy tất cả trái tim.', cost_gems: 60 },
  { code: 'streak_freeze', title: 'Băng bảo vệ streak', description: 'Giữ streak khi lỡ học một ngày. Tối đa 2 băng.', cost_gems: 100 },
];

async function getShop(userId) {
  const stats = await getStatsWithRegeneration(userId);
  return {
    gems: stats.gems,
    items: SHOP_ITEMS.map((item) => ({
      ...item,
      owned: item.code === 'streak_freeze' ? stats.streak_freezes : undefined,
      available: item.code !== 'streak_freeze' || stats.streak_freezes < 2,
    })),
  };
}

async function buyShopItem(userId, itemCode) {
  if (typeof itemCode !== 'string' || !SHOP_ITEMS.some((item) => item.code === itemCode)) {
    throw new AppError(400, 'Vật phẩm cửa hàng không hợp lệ.');
  }
  const item = SHOP_ITEMS.find((entry) => entry.code === itemCode);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const stats = await lockUserStats(connection, userId);
    const refreshed = await refreshHearts(connection, userId, stats);
    if (Number(refreshed.gems) < item.cost_gems) {
      throw new AppError(400, `Bạn chưa đủ kim cương. Cần ${item.cost_gems} kim cương.`);
    }
    if (itemCode === 'heart' && Number(refreshed.hearts) >= HEART_CAPACITY) {
      throw new AppError(400, 'Tim của bạn đã đầy.');
    }
    if (itemCode === 'streak_freeze' && Number(refreshed.streak_freezes) >= 2) {
      throw new AppError(400, 'Bạn đã có tối đa 2 băng bảo vệ streak.');
    }
    await connection.execute('UPDATE user_stats SET gems = gems - ? WHERE user_id = ?', [item.cost_gems, userId]);
    if (itemCode === 'heart') {
      await connection.execute(
        'UPDATE user_stats SET hearts = hearts + 1, hearts_updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
        [userId],
      );
    } else if (itemCode === 'heart_full') {
      await connection.execute(
        'UPDATE user_stats SET hearts = ?, hearts_updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
        [HEART_CAPACITY, userId],
      );
    } else {
      await connection.execute('UPDATE user_stats SET streak_freezes = streak_freezes + 1 WHERE user_id = ?', [userId]);
    }
    await connection.execute(
      'INSERT INTO user_purchases (user_id, item_code, cost_gems) VALUES (?, ?, ?)',
      [userId, itemCode, item.cost_gems],
    );
    const updatedStats = await readStats(connection, userId, false);
    await connection.commit();
    return { item_code: itemCode, cost_gems: item.cost_gems, stats: updatedStats };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

function validateQuestFields(body, partial = false) {
  const fields = ['code', 'title', 'description', 'period', 'metric', 'target', 'chest', 'is_active'];
  const supplied = fields.filter((field) => Object.prototype.hasOwnProperty.call(body, field));
  if (supplied.length === 0 || (partial && supplied.length === 0)) {
    throw new AppError(400, 'Cung cấp ít nhất một trường nhiệm vụ để cập nhật.');
  }
  const values = {};
  if (body.code !== undefined) {
    if (typeof body.code !== 'string' || !/^[a-z0-9_]{3,100}$/.test(body.code)) {
      throw new AppError(400, 'code chỉ gồm chữ thường, số và dấu gạch dưới (3-100 ký tự).');
    }
    values.code = body.code;
  }
  for (const field of ['title', 'description']) {
    if (body[field] !== undefined) {
      const max = field === 'title' ? 150 : 500;
      if (typeof body[field] !== 'string' || !body[field].trim() || body[field].trim().length > max) {
        throw new AppError(400, `${field} không hợp lệ (tối đa ${max} ký tự).`);
      }
      values[field] = body[field].trim();
    }
  }
  if (body.period !== undefined) values.period = validatePeriod(body.period);
  if (body.metric !== undefined) {
    if (!QUEST_METRICS.includes(body.metric)) throw new AppError(400, 'metric không hợp lệ.');
    values.metric = body.metric;
  }
  if (body.chest !== undefined) {
    if (!QUEST_CHESTS.includes(body.chest)) throw new AppError(400, 'chest phải là bronze, silver hoặc gold.');
    values.chest = body.chest;
  }
  if (body.target !== undefined) {
    if (!Number.isSafeInteger(body.target) || body.target < 1 || body.target > 1000000) {
      throw new AppError(400, 'target phải là số nguyên từ 1 đến 1000000.');
    }
    values.target = body.target;
  }
  if (body.is_active !== undefined) {
    if (![true, false, 0, 1].includes(body.is_active)) throw new AppError(400, 'is_active phải là boolean.');
    values.is_active = Number(Boolean(body.is_active));
  }
  if (!partial && fields.filter((field) => field !== 'is_active').some((field) => values[field] === undefined)) {
    throw new AppError(400, 'Cần cung cấp đầy đủ thông tin nhiệm vụ.');
  }
  if (!partial && values.is_active === undefined) values.is_active = 1;
  return values;
}

async function listQuests(search) {
  if (search !== undefined && (typeof search !== 'string' || search.trim().length > 100)) {
    throw new AppError(400, 'search phải có tối đa 100 ký tự.');
  }
  const trimmedSearch = search?.trim() || '';
  const searchClause = trimmedSearch ? 'WHERE code LIKE ? OR title LIKE ? OR description LIKE ?' : '';
  const value = `%${trimmedSearch}%`;
  const [rows] = await pool.query(
    `SELECT quests.id, quests.code, quests.title, quests.description, quests.period,
            quests.metric, quests.target, quests.chest, quests.is_active,
            quests.created_at, quests.updated_at,
            (SELECT COUNT(DISTINCT user_quests.user_id)
             FROM user_quests
             WHERE user_quests.quest_id = quests.id AND user_quests.completed_at IS NOT NULL) AS completed_users,
            (SELECT COUNT(*)
             FROM user_quests
             WHERE user_quests.quest_id = quests.id AND user_quests.claimed_at IS NOT NULL) AS claimed_chests
     FROM quests ${searchClause} ORDER BY period, id`,
    trimmedSearch ? [value, value, value] : [],
  );
  return rows.map((row) => ({
    ...row,
    target: Number(row.target),
    is_active: Boolean(row.is_active),
    completed_users: Number(row.completed_users),
    claimed_chests: Number(row.claimed_chests),
  }));
}

async function createQuest(body) {
  const values = validateQuestFields(body);
  try {
    const [result] = await pool.execute(
      `INSERT INTO quests (code, title, description, period, metric, target, chest, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [values.code, values.title, values.description, values.period, values.metric, values.target, values.chest, values.is_active],
    );
    const [rows] = await pool.execute('SELECT * FROM quests WHERE id = ?', [result.insertId]);
    return rows[0];
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new AppError(409, 'Mã nhiệm vụ đã tồn tại.');
    throw error;
  }
}

async function updateQuest(idValue, body) {
  const id = parseId(idValue, 'Quest id');
  const values = validateQuestFields(body, true);
  const fields = Object.keys(values).map((field) => `\`${field}\` = ?`);
  try {
    const [result] = await pool.execute(`UPDATE quests SET ${fields.join(', ')} WHERE id = ?`, [...Object.values(values), id]);
    if (result.affectedRows === 0) {
      const [existing] = await pool.execute('SELECT id FROM quests WHERE id = ?', [id]);
      if (!existing.length) throw new AppError(404, 'Không tìm thấy nhiệm vụ.');
    }
    const [rows] = await pool.execute('SELECT * FROM quests WHERE id = ?', [id]);
    return rows[0];
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new AppError(409, 'Mã nhiệm vụ đã tồn tại.');
    throw error;
  }
}

async function deleteQuest(idValue) {
  const id = parseId(idValue, 'Quest id');
  const [result] = await pool.execute('DELETE FROM quests WHERE id = ?', [id]);
  if (result.affectedRows === 0) throw new AppError(404, 'Không tìm thấy nhiệm vụ.');
  return { id };
}

module.exports = {
  parseId,
  getMe,
  completeLesson,
  completeReview,
  getInternalHearts,
  refillHeart,
  getCourseProgress,
  getLeaderboard,
  getAdminStats,
  getUserOverview,
  grantUserRewards,
  getAdminTimeseries,
  getDailyProgress,
  setDailyGoal,
  getMonthlyActivity,
  getMyQuests,
  claimQuest,
  claimPeriodBonus,
  getShop,
  buyShopItem,
  listQuests,
  createQuest,
  updateQuest,
  deleteQuest,
};
