const express = require('express');
const achievementController = require('../controllers/achievement.controller');
const progressController = require('../controllers/progress.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { requireRole, verifyToken } = require('../middlewares/auth.middleware');

const router = express.Router();
const adminOnly = [verifyToken, requireRole('admin')];

router.get('/me', verifyToken, asyncHandler(progressController.getMe));
router.get('/me/courses/:courseId', verifyToken, asyncHandler(progressController.getCourseProgress));
router.get('/leaderboard', verifyToken, asyncHandler(progressController.getLeaderboard));
router.post('/me/hearts/refill', verifyToken, asyncHandler(progressController.refillHeart));

router.get('/stats', ...adminOnly, asyncHandler(progressController.getStats));
router.get('/stats/timeseries', ...adminOnly, asyncHandler(progressController.getStatsTimeseries));
router.get('/achievements', ...adminOnly, asyncHandler(achievementController.listAchievements));
router.get('/achievements/:achievementId', ...adminOnly, asyncHandler(achievementController.getAchievement));
router.post('/achievements', ...adminOnly, asyncHandler(achievementController.createAchievement));
router.put('/achievements/:achievementId', ...adminOnly, asyncHandler(achievementController.updateAchievement));
router.delete('/achievements/:achievementId', ...adminOnly, asyncHandler(achievementController.deleteAchievement));

module.exports = router;
