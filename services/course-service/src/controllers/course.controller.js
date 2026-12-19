const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const isAdmin = (req) => req.user && req.user.role === 'admin';

function parseId(value, label) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw new AppError(400, `${label} must be a positive integer`);
  }
  return String(value);
}

function validateTitle(value) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > 150) {
    throw new AppError(400, 'Title must be between 1 and 150 characters');
  }
  return value.trim();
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

function validatePublished(value) {
  if (value === undefined) {
    return false;
  }
  if (typeof value !== 'boolean') {
    throw new AppError(400, 'is_published must be a boolean');
  }
  return value;
}

function getCourseFields(body, partial) {
  const fields = [];
  const values = [];
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

  if (!partial || has('title')) {
    fields.push('title = ?');
    values.push(validateTitle(body.title));
  }
  if (!partial || has('language_code')) {
    if (typeof body.language_code !== 'string' || !/^[a-zA-Z]{2,10}(?:-[a-zA-Z0-9]{2,8})*$/.test(body.language_code)) {
      throw new AppError(400, 'language_code must be a valid language code');
    }
    fields.push('language_code = ?');
    values.push(body.language_code);
  }
  if (!partial || has('description')) {
    if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
      throw new AppError(400, 'description must be a string or null');
    }
    fields.push('description = ?');
    values.push(body.description || null);
  }
  if (!partial || has('order_index')) {
    fields.push('order_index = ?');
    values.push(validateOrderIndex(body.order_index));
  }
  if (!partial || has('is_published')) {
    fields.push('is_published = ?');
    values.push(validatePublished(body.is_published));
  }
  return { fields, values };
}

function getContentFields(body, partial) {
  const fields = [];
  const values = [];
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

  if (!partial || has('title')) {
    fields.push('title = ?');
    values.push(validateTitle(body.title));
  }
  if (!partial || has('order_index')) {
    fields.push('order_index = ?');
    values.push(validateOrderIndex(body.order_index));
  }
  if (!partial || has('is_published')) {
    fields.push('is_published = ?');
    values.push(validatePublished(body.is_published));
  }
  return { fields, values };
}

async function listCourses(req, res) {
  const includeUnpublished = req.query.include_unpublished;
  if (includeUnpublished !== undefined && includeUnpublished !== 'true' && includeUnpublished !== 'false') {
    throw new AppError(400, 'include_unpublished must be true or false');
  }
  if (includeUnpublished === 'true' && !isAdmin(req)) {
    throw new AppError(403, 'Forbidden');
  }

  const whereClause = includeUnpublished === 'true' ? '' : 'WHERE is_published = TRUE';
  const [rows] = await pool.query(
    `SELECT id, title, language_code, description, order_index, is_published, created_at, updated_at
     FROM courses ${whereClause}
     ORDER BY order_index ASC, id ASC`,
  );
  res.json({ success: true, data: rows, message: 'Courses retrieved' });
}

async function getCourse(req, res) {
  const courseId = parseId(req.params.id, 'Course id');
  const [rows] = await pool.execute(
    `SELECT id, title, language_code, description, order_index, is_published, created_at, updated_at
     FROM courses WHERE id = ? LIMIT 1`,
    [courseId],
  );
  const course = rows[0];
  if (!course || (!course.is_published && !isAdmin(req))) {
    throw new AppError(404, 'Course not found');
  }

  const unitFilter = isAdmin(req) ? '' : ' AND is_published = TRUE';
  const [units] = await pool.execute(
    `SELECT id, course_id, title, order_index, is_published, created_at, updated_at
     FROM units WHERE course_id = ?${unitFilter}
     ORDER BY order_index ASC, id ASC`,
    [courseId],
  );
  if (units.length > 0) {
    const unitIds = units.map((unit) => unit.id);
    const [lessons] = await pool.query(
      `SELECT id, unit_id, title, order_index, is_published, created_at, updated_at
       FROM lessons
       WHERE unit_id IN (${unitIds.map(() => '?').join(',')})${unitFilter}
       ORDER BY order_index ASC, id ASC`,
      unitIds,
    );
    const lessonsByUnit = new Map(units.map((unit) => [String(unit.id), []]));
    for (const lesson of lessons) {
      lessonsByUnit.get(String(lesson.unit_id)).push(lesson);
    }
    for (const unit of units) {
      unit.lessons = lessonsByUnit.get(String(unit.id));
    }
  } else {
    for (const unit of units) {
      unit.lessons = [];
    }
  }

  course.units = units;
  res.json({ success: true, data: course, message: 'Course retrieved' });
}

async function createCourse(req, res) {
  const { fields, values } = getCourseFields(req.body, false);
  const [result] = await pool.execute(
    `INSERT INTO courses SET ${fields.join(', ')}`,
    values,
  );
  const [rows] = await pool.execute('SELECT * FROM courses WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, data: rows[0], message: 'Course created' });
}

async function updateCourse(req, res) {
  const courseId = parseId(req.params.id, 'Course id');
  const { fields, values } = getCourseFields(req.body, true);
  if (fields.length === 0) {
    throw new AppError(400, 'Provide at least one course field to update');
  }
  const [existing] = await pool.execute('SELECT id FROM courses WHERE id = ?', [courseId]);
  if (existing.length === 0) {
    throw new AppError(404, 'Course not found');
  }
  await pool.execute(`UPDATE courses SET ${fields.join(', ')} WHERE id = ?`, [...values, courseId]);
  const [rows] = await pool.execute('SELECT * FROM courses WHERE id = ?', [courseId]);
  res.json({ success: true, data: rows[0], message: 'Course updated' });
}

async function deleteCourse(req, res) {
  const courseId = parseId(req.params.id, 'Course id');
  const [result] = await pool.execute('DELETE FROM courses WHERE id = ?', [courseId]);
  if (result.affectedRows === 0) {
    throw new AppError(404, 'Course not found');
  }
  res.json({ success: true, data: { id: courseId }, message: 'Course deleted' });
}

async function createUnit(req, res) {
  const courseId = parseId(req.params.id, 'Course id');
  const [courses] = await pool.execute('SELECT id FROM courses WHERE id = ?', [courseId]);
  if (courses.length === 0) {
    throw new AppError(404, 'Course not found');
  }
  const { fields, values } = getContentFields(req.body, false);
  const [result] = await pool.execute(
    `INSERT INTO units (course_id, ${fields.map((field) => field.split(' = ')[0]).join(', ')})
     VALUES (${[courseId, ...values].map(() => '?').join(', ')})`,
    [courseId, ...values],
  );
  const [rows] = await pool.execute('SELECT * FROM units WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, data: rows[0], message: 'Unit created' });
}

async function updateUnit(req, res) {
  const unitId = parseId(req.params.unitId, 'Unit id');
  const { fields, values } = getContentFields(req.body, true);
  if (fields.length === 0) {
    throw new AppError(400, 'Provide at least one unit field to update');
  }
  const [existing] = await pool.execute('SELECT id FROM units WHERE id = ?', [unitId]);
  if (existing.length === 0) {
    throw new AppError(404, 'Unit not found');
  }
  await pool.execute(`UPDATE units SET ${fields.join(', ')} WHERE id = ?`, [...values, unitId]);
  const [rows] = await pool.execute('SELECT * FROM units WHERE id = ?', [unitId]);
  res.json({ success: true, data: rows[0], message: 'Unit updated' });
}

async function deleteUnit(req, res) {
  const unitId = parseId(req.params.unitId, 'Unit id');
  const [result] = await pool.execute('DELETE FROM units WHERE id = ?', [unitId]);
  if (result.affectedRows === 0) {
    throw new AppError(404, 'Unit not found');
  }
  res.json({ success: true, data: { id: unitId }, message: 'Unit deleted' });
}

async function createLesson(req, res) {
  const unitId = parseId(req.params.unitId, 'Unit id');
  const [units] = await pool.execute('SELECT id FROM units WHERE id = ?', [unitId]);
  if (units.length === 0) {
    throw new AppError(404, 'Unit not found');
  }
  const { fields, values } = getContentFields(req.body, false);
  const columnNames = fields.map((field) => field.split(' = ')[0]);
  const [result] = await pool.execute(
    `INSERT INTO lessons (unit_id, ${columnNames.join(', ')})
     VALUES (${[unitId, ...values].map(() => '?').join(', ')})`,
    [unitId, ...values],
  );
  const [rows] = await pool.execute('SELECT * FROM lessons WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, data: rows[0], message: 'Lesson created' });
}

async function updateLesson(req, res) {
  const lessonId = parseId(req.params.lessonId, 'Lesson id');
  const { fields, values } = getContentFields(req.body, true);
  if (fields.length === 0) {
    throw new AppError(400, 'Provide at least one lesson field to update');
  }
  const [existing] = await pool.execute('SELECT id FROM lessons WHERE id = ?', [lessonId]);
  if (existing.length === 0) {
    throw new AppError(404, 'Lesson not found');
  }
  await pool.execute(`UPDATE lessons SET ${fields.join(', ')} WHERE id = ?`, [...values, lessonId]);
  const [rows] = await pool.execute('SELECT * FROM lessons WHERE id = ?', [lessonId]);
  res.json({ success: true, data: rows[0], message: 'Lesson updated' });
}

async function deleteLesson(req, res) {
  const lessonId = parseId(req.params.lessonId, 'Lesson id');
  const [result] = await pool.execute('DELETE FROM lessons WHERE id = ?', [lessonId]);
  if (result.affectedRows === 0) {
    throw new AppError(404, 'Lesson not found');
  }
  res.json({ success: true, data: { id: lessonId }, message: 'Lesson deleted' });
}

module.exports = {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
  createUnit,
  updateUnit,
  deleteUnit,
  createLesson,
  updateLesson,
  deleteLesson,
};
