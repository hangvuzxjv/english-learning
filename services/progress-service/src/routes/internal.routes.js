const express = require('express');
const internalController = require('../controllers/internal.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { verifyInternalToken } = require('../middlewares/internalAuth.middleware');

const router = express.Router();

router.post('/lesson-completed', verifyInternalToken, asyncHandler(internalController.completeLesson));
router.post('/review-completed', verifyInternalToken, asyncHandler(internalController.completeReview));
router.get('/hearts/:userId', verifyInternalToken, asyncHandler(internalController.getHearts));

module.exports = router;
