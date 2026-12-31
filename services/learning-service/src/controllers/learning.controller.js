const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const isAdmin = (req) => req.user.role === 'admin';
const normalize = (value) => String(value).trim().toLowerCase().replace(/\s+/g, ' ');

function parseId(value, label) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw new AppError(400, `${label} must be a positive integer`);
  }
  return String(value);
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

async function assertLessonAccessible(lessonId, user) {
  const publicationFilter = user.role === 'admin'
    ? ''
    : ' AND lessons.is_published = TRUE AND units.is_published = TRUE AND courses.is_published = TRUE';
  const [lessons] = await pool.execute(
    `SELECT lessons.id
     FROM lessons
     JOIN units ON units.id = lessons.unit_id
     JOIN courses ON courses.id = units.course_id
     WHERE lessons.id = ?${publicationFilter}
     LIMIT 1`,
    [lessonId],
  );
  if (lessons.length === 0) {
    throw new AppError(404, 'Lesson not found');
  }
}

async function loadLessonQuestions(lessonId) {
  const [questions] = await pool.execute(
    `SELECT id, lesson_id, question_text, \`type\`, explanation, audio_text, order_index
     FROM questions
     WHERE lesson_id = ?
     ORDER BY order_index ASC, id ASC`,
    [lessonId],
  );
  if (questions.length === 0) {
    throw new AppError(409, 'Lesson has no questions');
  }

  return attachQuestionOptions(questions);
}

async function attachQuestionOptions(questions) {
  if (!questions.length) return questions;
  const questionIds = questions.map((question) => question.id);
  const [options] = await pool.query(
    `SELECT id, question_id, option_text, is_correct, match_left, match_right, order_index
     FROM question_options
     WHERE question_id IN (${questionIds.map(() => '?').join(',')})
     ORDER BY order_index ASC, id ASC`,
    questionIds,
  );
  const optionsByQuestion = new Map(questions.map((question) => [String(question.id), []]));
  for (const option of options) {
    optionsByQuestion.get(String(option.question_id)).push(option);
  }
  for (const question of questions) {
    question.options = optionsByQuestion.get(String(question.id));
  }
  return questions;
}

async function persistReviewAnswers(userId, results) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const result of results) {
      await connection.execute(
        'INSERT INTO question_attempts (user_id, question_id, is_correct) VALUES (?, ?, ?)',
        [userId, result.question_id, result.correct],
      );
      if (result.correct) {
        await connection.execute(
          `UPDATE user_wrong_questions
           SET resolved = 1
           WHERE user_id = ? AND question_id = ?`,
          [userId, result.question_id],
        );
      } else {
        await connection.execute(
          `INSERT INTO user_wrong_questions
             (user_id, question_id, wrong_count, last_wrong_at, resolved)
           VALUES (?, ?, 1, CURRENT_TIMESTAMP, 0)
           ON DUPLICATE KEY UPDATE
             wrong_count = wrong_count + 1,
             last_wrong_at = CURRENT_TIMESTAMP,
             resolved = 0`,
          [userId, result.question_id],
        );
      }
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getQuestionStatistics(req, res) {
  const [topWrong] = await pool.query(
    `SELECT questions.id AS question_id, questions.lesson_id, questions.question_text,
            questions.\`type\`, lessons.title AS lesson_title,
            courses.id AS course_id, courses.title AS course_title,
            COUNT(*) AS attempts,
            SUM(CASE WHEN question_attempts.is_correct = 0 THEN 1 ELSE 0 END) AS wrong_count,
            ROUND(100 * SUM(CASE WHEN question_attempts.is_correct = 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS wrong_rate
     FROM question_attempts
     JOIN questions ON questions.id = question_attempts.question_id
     JOIN lessons ON lessons.id = questions.lesson_id
     JOIN units ON units.id = lessons.unit_id
     JOIN courses ON courses.id = units.course_id
     GROUP BY questions.id, questions.lesson_id, questions.question_text, questions.\`type\`,
              lessons.title, courses.id, courses.title
     HAVING wrong_count > 0
     ORDER BY wrong_count DESC, wrong_rate DESC, questions.id ASC
     LIMIT 10`,
  );
  const [lessonAccuracy] = await pool.query(
    `SELECT lessons.id AS lesson_id, lessons.title AS lesson_title,
            units.title AS unit_title, courses.title AS course_title,
            COUNT(question_attempts.id) AS attempts,
            COALESCE(SUM(question_attempts.is_correct), 0) AS correct_count,
            CASE WHEN COUNT(question_attempts.id) = 0 THEN 0
                 ELSE ROUND(100 * SUM(question_attempts.is_correct) / COUNT(question_attempts.id), 1)
            END AS accuracy
     FROM lessons
     JOIN units ON units.id = lessons.unit_id
     JOIN courses ON courses.id = units.course_id
     LEFT JOIN questions ON questions.lesson_id = lessons.id
     LEFT JOIN question_attempts ON question_attempts.question_id = questions.id
     GROUP BY lessons.id, lessons.title, units.id, units.title, units.order_index,
              courses.id, courses.title, courses.order_index, lessons.order_index
     ORDER BY courses.order_index, units.order_index, lessons.order_index, lessons.id`,
  );
  res.json({
    success: true,
    data: {
      top_wrong_questions: topWrong.map((row) => ({
        ...row,
        attempts: Number(row.attempts),
        wrong_count: Number(row.wrong_count),
        wrong_rate: Number(row.wrong_rate),
      })),
      lesson_accuracy: lessonAccuracy.map((row) => ({
        ...row,
        attempts: Number(row.attempts),
        correct_count: Number(row.correct_count),
        accuracy: Number(row.accuracy),
      })),
    },
    message: 'Question statistics retrieved',
  });
}

function formatLearnerQuestion(question) {
  const response = {
    question_id: question.id,
    type: question.type,
    question_text: question.question_text,
    audio_text: question.type === 'listening' ? question.audio_text : null,
  };
  if (question.type === 'matching') {
    response.matching = {
      left_items: shuffle(question.options.map((option) => option.match_left).filter(Boolean)),
      right_items: shuffle(question.options.map((option) => option.match_right).filter(Boolean)),
    };
  } else {
    response.options = shuffle(question.options.map((option) => ({
      id: option.id,
      text: option.option_text,
    })));
  }
  return response;
}

function getCorrectAnswer(question) {
  if (question.type === 'multiple_choice') {
    const correct = question.options.filter((option) => option.is_correct);
    if (correct.length !== 1) {
      throw new AppError(409, `Question ${question.id} must have exactly one correct option`);
    }
    return { id: correct[0].id, text: correct[0].option_text };
  }
  if (question.type === 'fill_blank' || question.type === 'listening') {
    const correct = question.options.filter((option) => option.is_correct);
    if (correct.length === 0) {
      throw new AppError(409, `Question ${question.id} has no correct answer configured`);
    }
    return correct.map((option) => option.option_text);
  }
  if (question.type === 'matching') {
    const pairs = question.options
      .filter((option) => option.match_left && option.match_right)
      .map((option) => ({ left: option.match_left, right: option.match_right }));
    const uniqueLeft = new Set(pairs.map((pair) => normalize(pair.left)));
    const uniqueRight = new Set(pairs.map((pair) => normalize(pair.right)));
    if (
      pairs.length === 0 ||
      pairs.length !== question.options.length ||
      uniqueLeft.size !== pairs.length ||
      uniqueRight.size !== pairs.length
    ) {
      throw new AppError(409, `Question ${question.id} has incomplete matching pairs`);
    }
    return pairs;
  }
  throw new AppError(409, `Question ${question.id} has an unsupported type`);
}

function validateAnswerShape(question, answer) {
  if (question.type === 'multiple_choice') {
    if (!(typeof answer === 'string' || typeof answer === 'number') || String(answer).length === 0) {
      throw new AppError(400, `Answer for question ${question.id} must be an option id`);
    }
    return;
  }
  if (question.type === 'fill_blank' || question.type === 'listening') {
    if (typeof answer !== 'string' || answer.trim().length === 0 || answer.length > 500) {
      throw new AppError(400, `Answer for question ${question.id} must be a non-empty string`);
    }
    return;
  }
  if (question.type === 'matching') {
    if (
      !Array.isArray(answer) ||
      answer.some((pair) =>
        !pair ||
        typeof pair.left !== 'string' ||
        typeof pair.right !== 'string' ||
        pair.left.trim().length === 0 ||
        pair.right.trim().length === 0
      )
    ) {
      throw new AppError(400, `Answer for question ${question.id} must be an array of matching pairs`);
    }
    return;
  }
  throw new AppError(409, `Question ${question.id} has an unsupported type`);
}

function isCorrectAnswer(question, answer, correctAnswer) {
  if (question.type === 'multiple_choice') {
    return String(answer) === String(correctAnswer.id);
  }
  if (question.type === 'fill_blank' || question.type === 'listening') {
    return correctAnswer.some((value) => normalize(value) === normalize(answer));
  }
  const submittedPairs = new Map(answer.map((pair) => [normalize(pair.left), normalize(pair.right)]));
  const expectedPairs = new Map(correctAnswer.map((pair) => [normalize(pair.left), normalize(pair.right)]));
  return (
    answer.length === correctAnswer.length &&
    submittedPairs.size === answer.length &&
    submittedPairs.size === expectedPairs.size &&
    [...expectedPairs].every(([left, right]) => submittedPairs.get(left) === right)
  );
}

function getSelectedAnswer(question, answer) {
  if (question.type === 'multiple_choice') {
    const option = question.options.find((item) => String(item.id) === String(answer));
    return option ? { id: option.id, text: option.option_text } : String(answer);
  }
  return answer;
}

function gradeQuestions(questions, answers) {
  if (!Array.isArray(answers) || answers.length !== questions.length || answers.length === 0) {
    throw new AppError(400, 'answers must contain one answer for every question');
  }

  const answersById = new Map();
  for (const item of answers) {
    if (!item || item.question_id === undefined) {
      throw new AppError(400, 'Each answer requires question_id and answer');
    }
    const questionId = parseId(item.question_id, 'question_id');
    if (answersById.has(questionId)) {
      throw new AppError(400, 'Duplicate question_id in answers');
    }
    answersById.set(questionId, item.answer);
  }

  const questionIds = new Set(questions.map((question) => String(question.id)));
  if (answersById.size !== questions.length || [...answersById.keys()].some((questionId) => !questionIds.has(questionId))) {
    throw new AppError(400, 'answers must match the requested questions');
  }

  return questions.map((question) => {
    const answer = answersById.get(String(question.id));
    validateAnswerShape(question, answer);
    const correctAnswer = getCorrectAnswer(question);
    const correct = isCorrectAnswer(question, answer, correctAnswer);
    if (correct) return { question_id: question.id, correct };
    return {
      question_id: question.id,
      correct,
      question_text: question.question_text,
      selected_answer: getSelectedAnswer(question, answer),
      correct_answer: correctAnswer,
      explanation: question.explanation,
    };
  });
}

async function getLessonQuestions(req, res) {
  const lessonId = parseId(req.params.lessonId, 'Lesson id');
  await assertLessonAccessible(lessonId, req.user);
  const questions = await loadLessonQuestions(lessonId);
  for (const question of questions) {
    getCorrectAnswer(question);
  }
  res.json({
    success: true,
    data: { lesson_id: lessonId, questions: shuffle(questions).map(formatLearnerQuestion) },
    message: 'Questions retrieved',
  });
}

async function submitLesson(req, res) {
  const lessonId = parseId(req.params.lessonId, 'Lesson id');
  await assertLessonAccessible(lessonId, req.user);
  let heartCheck;
  try {
    const progressUrl = process.env.PROGRESS_SERVICE_URL || 'http://progress-service:3004';
    const response = await fetch(
      `${progressUrl}/internal/hearts/${encodeURIComponent(req.user.id)}`,
      {
        headers: { 'x-internal-token': process.env.INTERNAL_SERVICE_TOKEN || '' },
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!response.ok) {
      throw new Error(`Progress service returned HTTP ${response.status}`);
    }
    heartCheck = await response.json();
  } catch (error) {
    console.error('Unable to verify hearts before lesson submission:', error.message);
    throw new AppError(503, 'Unable to verify available hearts');
  }
  if (!heartCheck || !heartCheck.success || !heartCheck.data || !Number.isInteger(heartCheck.data.hearts)) {
    console.error('Progress service returned an invalid hearts response');
    throw new AppError(503, 'Unable to verify available hearts');
  }
  if (heartCheck.data.hearts <= 0) {
    throw new AppError(403, 'No hearts remaining');
  }

  const questions = await loadLessonQuestions(lessonId);
  const results = gradeQuestions(questions, req.body.answers);
  const correctCount = results.filter((result) => result.correct).length;
  const wrongCount = results.length - correctCount;
  const score = Math.round((correctCount / results.length) * 100);
  await persistReviewAnswers(req.user.id, results);

  try {
    const progressUrl = process.env.PROGRESS_SERVICE_URL || 'http://progress-service:3004';
    const response = await fetch(`${progressUrl}/internal/lesson-completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-token': process.env.INTERNAL_SERVICE_TOKEN || '',
      },
      body: JSON.stringify({
        user_id: req.user.id,
        lesson_id: lessonId,
        score,
        wrong_count: wrongCount,
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      throw new Error(`Progress service returned HTTP ${response.status}`);
    }
  } catch (error) {
    console.error('Progress service notification failed:', error.message);
  }

  res.json({
    success: true,
    data: {
      lesson_id: lessonId,
      results,
      score,
      correct_count: correctCount,
      total_questions: results.length,
      wrong_count: wrongCount,
    },
    message: 'Lesson submitted',
  });
}

async function getReviewCount(req, res) {
  const [[row]] = await pool.execute(
    `SELECT COUNT(*) AS count
     FROM user_wrong_questions
     WHERE user_id = ? AND resolved = 0`,
    [req.user.id],
  );
  res.json({
    success: true,
    data: { count: Number(row.count) },
    message: 'Review count retrieved',
  });
}

async function getReviewQuestions(req, res) {
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new AppError(400, 'limit must be an integer between 1 and 50');
  }
  const [[countRow]] = await pool.execute(
    `SELECT COUNT(*) AS count
     FROM user_wrong_questions
     WHERE user_id = ? AND resolved = 0`,
    [req.user.id],
  );
  const [questions] = await pool.execute(
    `SELECT questions.id, questions.lesson_id, questions.question_text, questions.\`type\`,
            questions.explanation, questions.audio_text, questions.order_index
     FROM user_wrong_questions
     JOIN questions ON questions.id = user_wrong_questions.question_id
     WHERE user_wrong_questions.user_id = ? AND user_wrong_questions.resolved = 0
     ORDER BY RAND()
     LIMIT ?`,
    [req.user.id, limit],
  );
  await attachQuestionOptions(questions);
  for (const question of questions) getCorrectAnswer(question);
  res.json({
    success: true,
    data: {
      count: Number(countRow.count),
      questions: shuffle(questions).map(formatLearnerQuestion),
    },
    message: 'Review questions retrieved',
  });
}

async function submitReview(req, res) {
  const answers = req.body.answers;
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new AppError(400, 'answers must contain at least one answer');
  }
  const questionIds = answers.map((item) => {
    if (!item || item.question_id === undefined) {
      throw new AppError(400, 'Each answer requires question_id and answer');
    }
    return parseId(item.question_id, 'question_id');
  });
  if (new Set(questionIds).size !== questionIds.length) {
    throw new AppError(400, 'Duplicate question_id in answers');
  }
  const [questions] = await pool.query(
    `SELECT questions.id, questions.lesson_id, questions.question_text, questions.\`type\`,
            questions.explanation, questions.audio_text, questions.order_index
     FROM user_wrong_questions
     JOIN questions ON questions.id = user_wrong_questions.question_id
     WHERE user_wrong_questions.user_id = ?
       AND user_wrong_questions.resolved = 0
       AND user_wrong_questions.question_id IN (${questionIds.map(() => '?').join(',')})`,
    [req.user.id, ...questionIds],
  );
  if (questions.length !== questionIds.length) {
    throw new AppError(400, 'answers must refer to unresolved questions for this user');
  }
  await attachQuestionOptions(questions);
  const results = gradeQuestions(questions, answers);
  const correctCount = results.filter((result) => result.correct).length;
  const wrongCount = results.length - correctCount;
  const score = Math.round((correctCount / results.length) * 100);
  await persistReviewAnswers(req.user.id, results);

  try {
    const progressUrl = process.env.PROGRESS_SERVICE_URL || 'http://progress-service:3004';
    const response = await fetch(`${progressUrl}/internal/review-completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-token': process.env.INTERNAL_SERVICE_TOKEN || '',
      },
      body: JSON.stringify({ user_id: req.user.id, correct_count: correctCount }),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      throw new Error(`Progress service returned HTTP ${response.status}`);
    }
  } catch (error) {
    console.error('Progress service review notification failed:', error.message);
  }

  res.json({
    success: true,
    data: {
      lesson_id: 'review',
      results,
      score,
      correct_count: correctCount,
      total_questions: results.length,
      wrong_count: wrongCount,
    },
    message: 'Review submitted',
  });
}

module.exports = {
  getLessonQuestions,
  submitLesson,
  getReviewCount,
  getReviewQuestions,
  submitReview,
  getQuestionStatistics,
};
