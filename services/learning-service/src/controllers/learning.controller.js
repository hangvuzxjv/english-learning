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
  const answers = req.body.answers;
  if (!Array.isArray(answers) || answers.length !== questions.length) {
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
  if ([...answersById.keys()].some((questionId) => !questionIds.has(questionId))) {
    throw new AppError(400, 'answers contains a question outside this lesson');
  }

  const results = questions.map((question) => {
    const questionId = String(question.id);
    const answer = answersById.get(questionId);
    validateAnswerShape(question, answer);
    const correctAnswer = getCorrectAnswer(question);
    return {
      question_id: question.id,
      correct: isCorrectAnswer(question, answer, correctAnswer),
      correct_answer: correctAnswer,
      explanation: question.explanation,
    };
  });
  const correctCount = results.filter((result) => result.correct).length;
  const wrongCount = results.length - correctCount;
  const score = Math.round((correctCount / results.length) * 100);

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

module.exports = { getLessonQuestions, submitLesson };
