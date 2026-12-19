const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const questionTypes = new Set(['multiple_choice', 'fill_blank', 'matching', 'listening']);

function parseId(value, label) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw new AppError(400, `${label} must be a positive integer`);
  }
  return String(value);
}

function validateText(value, label, maxLength) {
  if (
    typeof value !== 'string' ||
    value.trim().length === 0 ||
    (maxLength && value.trim().length > maxLength)
  ) {
    throw new AppError(400, `${label} is required${maxLength ? ` and must be at most ${maxLength} characters` : ''}`);
  }
  return value.trim();
}

function validateOptionalText(value, label) {
  if (value !== undefined && value !== null && typeof value !== 'string') {
    throw new AppError(400, `${label} must be a string or null`);
  }
  return value ? value : null;
}

function validateOrderIndex(value) {
  if (value === undefined) {
    return 0;
  }
  if (!Number.isInteger(value) || value < 0 || value > 4294967295) {
    throw new AppError(400, 'order_index must be a non-negative integer');
  }
  return value;
}

function validateQuestionBody(body) {
  const lessonId = parseId(body.lesson_id, 'lesson_id');
  const questionText = validateText(body.question_text, 'question_text');
  if (!questionTypes.has(body.type)) {
    throw new AppError(400, 'type must be multiple_choice, fill_blank, matching, or listening');
  }
  const audioText = validateOptionalText(body.audio_text, 'audio_text');
  if (body.type === 'listening' && !audioText) {
    throw new AppError(400, 'audio_text is required for listening questions');
  }
  return {
    lessonId,
    questionText,
    type: body.type,
    explanation: validateOptionalText(body.explanation, 'explanation'),
    audioText,
    orderIndex: validateOrderIndex(body.order_index),
  };
}

function validateOption(type, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Each option must be a JSON object');
  }
  const orderIndex = validateOrderIndex(body.order_index);
  if (type === 'matching') {
    const matchLeft = validateText(body.match_left, 'match_left', 500);
    const matchRight = validateText(body.match_right, 'match_right', 500);
    return {
      optionText: `${matchLeft} => ${matchRight}`,
      isCorrect: false,
      matchLeft,
      matchRight,
      orderIndex,
    };
  }

  if (typeof body.is_correct !== 'boolean') {
    throw new AppError(400, 'is_correct must be a boolean');
  }
  return {
    optionText: validateText(body.option_text, 'option_text', 500),
    isCorrect: body.is_correct,
    matchLeft: null,
    matchRight: null,
    orderIndex,
  };
}

function validateOptionList(type, options) {
  if (options === undefined) {
    return [];
  }
  if (!Array.isArray(options)) {
    throw new AppError(400, 'options must be an array');
  }
  const normalized = options.map((option) => validateOption(type, option));
  if (type === 'multiple_choice' && normalized.length > 0) {
    if (normalized.length < 2 || normalized.filter((option) => option.isCorrect).length !== 1) {
      throw new AppError(400, 'Multiple-choice questions require at least two options and exactly one correct option');
    }
  }
  if ((type === 'fill_blank' || type === 'listening') && normalized.length > 0) {
    if (!normalized.some((option) => option.isCorrect)) {
      throw new AppError(400, 'At least one option must be correct');
    }
  }
  if (type === 'matching') {
    const leftItems = normalized.map((option) => option.matchLeft.toLowerCase());
    const rightItems = normalized.map((option) => option.matchRight.toLowerCase());
    if (new Set(leftItems).size !== normalized.length || new Set(rightItems).size !== normalized.length) {
      throw new AppError(400, 'Matching pairs must have unique left and right items');
    }
  }
  return normalized;
}

async function ensureLessonExists(lessonId) {
  const [rows] = await pool.execute('SELECT id FROM lessons WHERE id = ?', [lessonId]);
  if (rows.length === 0) {
    throw new AppError(404, 'Lesson not found');
  }
}

async function getQuestionWithOptions(questionId) {
  const [rows] = await pool.execute(
    `SELECT id, lesson_id, question_text, \`type\`, explanation, audio_text, order_index,
            created_at, updated_at
     FROM questions WHERE id = ? LIMIT 1`,
    [questionId],
  );
  if (rows.length === 0) {
    throw new AppError(404, 'Question not found');
  }
  const question = rows[0];
  const [options] = await pool.execute(
    `SELECT id, question_id, option_text, is_correct, match_left, match_right, order_index,
            created_at, updated_at
     FROM question_options WHERE question_id = ?
     ORDER BY order_index ASC, id ASC`,
    [questionId],
  );
  question.options = options;
  return question;
}

async function listQuestionOptions(req, res) {
  const questionId = parseId(req.params.questionId, 'Question id');
  const question = await getQuestionWithOptions(questionId);
  res.json({ success: true, data: question.options, message: 'Question options retrieved' });
}

async function listQuestions(req, res) {
  const lessonId = req.query.lesson_id === undefined
    ? null
    : parseId(req.query.lesson_id, 'lesson_id');
  if (req.query.search !== undefined && typeof req.query.search !== 'string') {
    throw new AppError(400, 'search must be a string of at most 100 characters');
  }
  const search = req.query.search === undefined ? '' : req.query.search.trim();
  if (search.length > 100) {
    throw new AppError(400, 'search must be a string of at most 100 characters');
  }
  const conditions = [];
  const values = [];
  if (lessonId !== null) {
    conditions.push('lesson_id = ?');
    values.push(lessonId);
  }
  if (search) {
    conditions.push('(question_text LIKE ? OR explanation LIKE ? OR audio_text LIKE ?)');
    values.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [questions] = await pool.execute(
    `SELECT id, lesson_id, question_text, \`type\`, explanation, audio_text, order_index,
            created_at, updated_at
     FROM questions ${whereClause}
     ORDER BY lesson_id ASC, order_index ASC, id ASC`,
    values,
  );
  if (questions.length > 0) {
    const questionIds = questions.map((question) => question.id);
    const [options] = await pool.query(
      `SELECT id, question_id, option_text, is_correct, match_left, match_right, order_index,
              created_at, updated_at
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
  }
  res.json({ success: true, data: questions, message: 'Questions retrieved' });
}

async function getQuestion(req, res) {
  const questionId = parseId(req.params.questionId, 'Question id');
  const question = await getQuestionWithOptions(questionId);
  res.json({ success: true, data: question, message: 'Question retrieved' });
}

async function createQuestion(req, res) {
  const question = validateQuestionBody(req.body);
  const options = validateOptionList(question.type, req.body.options);
  await ensureLessonExists(question.lessonId);

  const connection = await pool.getConnection();
  let questionId;
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      `INSERT INTO questions (lesson_id, question_text, \`type\`, explanation, audio_text, order_index)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        question.lessonId,
        question.questionText,
        question.type,
        question.explanation,
        question.audioText,
        question.orderIndex,
      ],
    );
    questionId = result.insertId;
    for (const option of options) {
      await connection.execute(
        `INSERT INTO question_options
           (question_id, option_text, is_correct, match_left, match_right, order_index)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          questionId,
          option.optionText,
          option.isCorrect,
          option.matchLeft,
          option.matchRight,
          option.orderIndex,
        ],
      );
    }
    await connection.commit();
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Question creation rollback failed:', rollbackError);
    }
    throw error;
  } finally {
    connection.release();
  }

  const created = await getQuestionWithOptions(questionId);
  res.status(201).json({ success: true, data: created, message: 'Question created' });
}

async function updateQuestion(req, res) {
  const questionId = parseId(req.params.questionId, 'Question id');
  const current = await getQuestionWithOptions(questionId);
  const body = req.body;
  const updates = [];
  const values = [];

  if (Object.prototype.hasOwnProperty.call(body, 'lesson_id')) {
    const lessonId = parseId(body.lesson_id, 'lesson_id');
    await ensureLessonExists(lessonId);
    updates.push('lesson_id = ?');
    values.push(lessonId);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'question_text')) {
    updates.push('question_text = ?');
    values.push(validateText(body.question_text, 'question_text'));
  }

  let questionType = current.type;
  if (Object.prototype.hasOwnProperty.call(body, 'type')) {
    if (!questionTypes.has(body.type)) {
      throw new AppError(400, 'type must be multiple_choice, fill_blank, matching, or listening');
    }
    questionType = body.type;
    updates.push('`type` = ?');
    values.push(questionType);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'explanation')) {
    updates.push('explanation = ?');
    values.push(validateOptionalText(body.explanation, 'explanation'));
  }

  let audioText = current.audio_text;
  if (Object.prototype.hasOwnProperty.call(body, 'audio_text')) {
    audioText = validateOptionalText(body.audio_text, 'audio_text');
    updates.push('audio_text = ?');
    values.push(audioText);
  }
  if (questionType === 'listening' && !audioText) {
    throw new AppError(400, 'audio_text is required for listening questions');
  }
  if (Object.prototype.hasOwnProperty.call(body, 'order_index')) {
    updates.push('order_index = ?');
    values.push(validateOrderIndex(body.order_index));
  }
  if (updates.length === 0) {
    throw new AppError(400, 'Provide at least one question field to update');
  }

  values.push(questionId);
  await pool.execute(`UPDATE questions SET ${updates.join(', ')} WHERE id = ?`, values);
  const updated = await getQuestionWithOptions(questionId);
  res.json({ success: true, data: updated, message: 'Question updated' });
}

async function deleteQuestion(req, res) {
  const questionId = parseId(req.params.questionId, 'Question id');
  const [result] = await pool.execute('DELETE FROM questions WHERE id = ?', [questionId]);
  if (result.affectedRows === 0) {
    throw new AppError(404, 'Question not found');
  }
  res.json({ success: true, data: { id: questionId }, message: 'Question deleted' });
}

async function createQuestionOption(req, res) {
  const questionId = parseId(req.params.questionId, 'Question id');
  const [questions] = await pool.execute('SELECT `type` FROM questions WHERE id = ?', [questionId]);
  if (questions.length === 0) {
    throw new AppError(404, 'Question not found');
  }
  const option = validateOption(questions[0].type, req.body);
  if (questions[0].type === 'matching') {
    const [existingOptions] = await pool.execute(
      'SELECT match_left, match_right FROM question_options WHERE question_id = ?',
      [questionId],
    );
    ensureUniqueMatchPair(option, existingOptions);
  }
  const [result] = await pool.execute(
    `INSERT INTO question_options
       (question_id, option_text, is_correct, match_left, match_right, order_index)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      questionId,
      option.optionText,
      option.isCorrect,
      option.matchLeft,
      option.matchRight,
      option.orderIndex,
    ],
  );
  const [rows] = await pool.execute('SELECT * FROM question_options WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, data: rows[0], message: 'Question option created' });
}

async function updateQuestionOption(req, res) {
  const optionId = parseId(req.params.optionId, 'Option id');
  const [rows] = await pool.execute(
    `SELECT question_options.id, question_options.question_id, questions.\`type\`
     FROM question_options
     JOIN questions ON questions.id = question_options.question_id
     WHERE question_options.id = ?`,
    [optionId],
  );
  if (rows.length === 0) {
    throw new AppError(404, 'Question option not found');
  }
  const option = validateOption(rows[0].type, req.body);
  if (rows[0].type === 'matching') {
    const [existingOptions] = await pool.execute(
      'SELECT match_left, match_right FROM question_options WHERE question_id = ? AND id <> ?',
      [rows[0].question_id, optionId],
    );
    ensureUniqueMatchPair(option, existingOptions);
  }
  await pool.execute(
    `UPDATE question_options
     SET option_text = ?, is_correct = ?, match_left = ?, match_right = ?, order_index = ?
     WHERE id = ?`,
    [
      option.optionText,
      option.isCorrect,
      option.matchLeft,
      option.matchRight,
      option.orderIndex,
      optionId,
    ],
  );
  const [updated] = await pool.execute('SELECT * FROM question_options WHERE id = ?', [optionId]);
  res.json({ success: true, data: updated[0], message: 'Question option updated' });
}

function ensureUniqueMatchPair(option, existingOptions) {
  const normalize = (value) => value.trim().toLowerCase();
  if (existingOptions.some((existing) =>
    normalize(existing.match_left || '') === normalize(option.matchLeft) ||
    normalize(existing.match_right || '') === normalize(option.matchRight)
  )) {
    throw new AppError(409, 'Matching pairs must have unique left and right items');
  }
}

async function deleteQuestionOption(req, res) {
  const optionId = parseId(req.params.optionId, 'Option id');
  const [result] = await pool.execute('DELETE FROM question_options WHERE id = ?', [optionId]);
  if (result.affectedRows === 0) {
    throw new AppError(404, 'Question option not found');
  }
  res.json({ success: true, data: { id: optionId }, message: 'Question option deleted' });
}

module.exports = {
  listQuestions,
  listQuestionOptions,
  getQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  createQuestionOption,
  updateQuestionOption,
  deleteQuestionOption,
};
