const { pool } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { parseId } = require('../services/progress.service');

function validateName(value) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > 100) {
    throw new AppError(400, 'name must be between 1 and 100 characters');
  }
  return value.trim();
}

function validateTitle(value) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > 100) {
    throw new AppError(400, 'title must be between 1 and 100 characters');
  }
  return value.trim();
}

function validateDescription(value) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > 500) {
    throw new AppError(400, 'description must be between 1 and 500 characters');
  }
  return value.trim();
}

function validateSearch(value) {
  if (value === undefined) {
    return '';
  }
  if (typeof value !== 'string' || value.trim().length > 100) {
    throw new AppError(400, 'search must be a string of at most 100 characters');
  }
  return value.trim();
}

async function listAchievements(req, res) {
  const search = validateSearch(req.query.search);
  const whereClause = search
    ? 'WHERE name LIKE ? OR title LIKE ? OR description LIKE ?'
    : '';
  const searchValue = `%${search}%`;
  const [rows] = await pool.query(
    `SELECT id, name, COALESCE(NULLIF(title, ''), name) AS title, description, created_at, updated_at
     FROM achievements ${whereClause} ORDER BY id ASC`,
    search ? [searchValue, searchValue, searchValue] : [],
  );
  res.json({ success: true, data: rows, message: 'Achievements retrieved' });
}

async function getAchievement(req, res) {
  const achievementId = parseId(req.params.achievementId, 'Achievement id');
  const [rows] = await pool.execute(
    `SELECT id, name, COALESCE(NULLIF(title, ''), name) AS title, description, created_at, updated_at
     FROM achievements WHERE id = ? LIMIT 1`,
    [achievementId],
  );
  if (rows.length === 0) {
    throw new AppError(404, 'Achievement not found');
  }
  res.json({ success: true, data: rows[0], message: 'Achievement retrieved' });
}

async function createAchievement(req, res) {
  const name = validateName(req.body.name);
  const title = req.body.title === undefined ? name : validateTitle(req.body.title);
  const description = validateDescription(req.body.description);
  try {
    const [result] = await pool.execute(
      'INSERT INTO achievements (name, title, description) VALUES (?, ?, ?)',
      [name, title, description],
    );
    const [rows] = await pool.execute(
      `SELECT id, name, COALESCE(NULLIF(title, ''), name) AS title, description, created_at, updated_at
       FROM achievements WHERE id = ?`,
      [result.insertId],
    );
    res.status(201).json({ success: true, data: rows[0], message: 'Achievement created' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Achievement name already exists');
    }
    throw error;
  }
}

async function updateAchievement(req, res) {
  const achievementId = parseId(req.params.achievementId, 'Achievement id');
  const hasName = Object.prototype.hasOwnProperty.call(req.body, 'name');
  const hasTitle = Object.prototype.hasOwnProperty.call(req.body, 'title');
  const hasDescription = Object.prototype.hasOwnProperty.call(req.body, 'description');
  if (!hasName && !hasTitle && !hasDescription) {
    throw new AppError(400, 'Provide name, title or description to update');
  }

  const fields = [];
  const values = [];
  if (hasName) {
    fields.push('name = ?');
    values.push(validateName(req.body.name));
  }
  if (hasTitle) {
    fields.push('title = ?');
    values.push(validateTitle(req.body.title));
  }
  if (hasDescription) {
    fields.push('description = ?');
    values.push(validateDescription(req.body.description));
  }

  const [existing] = await pool.execute('SELECT id FROM achievements WHERE id = ?', [achievementId]);
  if (existing.length === 0) {
    throw new AppError(404, 'Achievement not found');
  }
  try {
    await pool.execute(`UPDATE achievements SET ${fields.join(', ')} WHERE id = ?`, [...values, achievementId]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Achievement name already exists');
    }
    throw error;
  }
  const [rows] = await pool.execute(
    `SELECT id, name, COALESCE(NULLIF(title, ''), name) AS title, description, created_at, updated_at
     FROM achievements WHERE id = ?`,
    [achievementId],
  );
  res.json({ success: true, data: rows[0], message: 'Achievement updated' });
}

async function deleteAchievement(req, res) {
  const achievementId = parseId(req.params.achievementId, 'Achievement id');
  const [result] = await pool.execute('DELETE FROM achievements WHERE id = ?', [achievementId]);
  if (result.affectedRows === 0) {
    throw new AppError(404, 'Achievement not found');
  }
  res.json({ success: true, data: { id: achievementId }, message: 'Achievement deleted' });
}

module.exports = {
  listAchievements,
  getAchievement,
  createAchievement,
  updateAchievement,
  deleteAchievement,
};
