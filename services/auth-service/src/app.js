const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const { pool } = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const { AppError, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '16kb' }));
app.use((req, res, next) => {
  if (req.body === undefined) {
    req.body = {};
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return next(new AppError(400, 'Request body must be a JSON object'));
  }
  return next();
});

app.get('/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, data: { status: 'OK' }, message: 'OK' });
  } catch (error) {
    next(error);
  }
});

app.use('/', authRoutes);
app.use('/', userRoutes);

app.use((req, res, next) => {
  next(new AppError(404, 'Route not found'));
});
app.use(errorHandler);

module.exports = app;
