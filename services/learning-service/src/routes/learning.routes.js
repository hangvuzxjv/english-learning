const express = require('express');
const learningController = require('../controllers/learning.controller');
const questionController = require('../controllers/question.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { requireRole, verifyToken } = require('../middlewares/auth.middleware');

const router = express.Router();
const adminOnly = [verifyToken, requireRole('admin')];

router.get('/lessons/:lessonId/questions', verifyToken, asyncHandler(learningController.getLessonQuestions));
router.post('/lessons/:lessonId/submit', verifyToken, asyncHandler(learningController.submitLesson));
router.get('/review', verifyToken, asyncHandler(learningController.getReviewQuestions));
router.get('/review/count', verifyToken, asyncHandler(learningController.getReviewCount));
router.post('/review/submit', verifyToken, asyncHandler(learningController.submitReview));

router.get('/stats/questions', ...adminOnly, asyncHandler(learningController.getQuestionStatistics));
router.get('/questions', ...adminOnly, asyncHandler(questionController.listQuestions));
router.get('/questions/:questionId', ...adminOnly, asyncHandler(questionController.getQuestion));
router.post('/questions', ...adminOnly, asyncHandler(questionController.createQuestion));
router.put('/questions/:questionId', ...adminOnly, asyncHandler(questionController.updateQuestion));
router.delete('/questions/:questionId', ...adminOnly, asyncHandler(questionController.deleteQuestion));

router.get('/questions/:questionId/options', ...adminOnly, asyncHandler(questionController.listQuestionOptions));
router.post('/questions/:questionId/options', ...adminOnly, asyncHandler(questionController.createQuestionOption));
router.put('/options/:optionId', ...adminOnly, asyncHandler(questionController.updateQuestionOption));
router.delete('/options/:optionId', ...adminOnly, asyncHandler(questionController.deleteQuestionOption));

module.exports = router;
