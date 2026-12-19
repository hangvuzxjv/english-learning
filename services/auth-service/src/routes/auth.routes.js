const express = require('express');
const rateLimit = require('express-rate-limit');
const { login, register } = require('../controllers/auth.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');

const router = express.Router();

function createAuthLimiter(max) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json({
        success: false,
        data: null,
        message: 'Too many authentication attempts. Please try again later.',
      });
    },
  });
}

router.post('/register', createAuthLimiter(5), asyncHandler(register));
router.post('/login', createAuthLimiter(10), asyncHandler(login));

module.exports = router;
