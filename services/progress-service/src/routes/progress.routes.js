const express = require('express');
const achievementController = require('../controllers/achievement.controller');
const questController = require('../controllers/quest.controller');
const progressController = require('../controllers/progress.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { requireRole, verifyToken } = require('../middlewares/auth.middleware');

const router = express.Router();
const adminOnly = [verifyToken, requireRole('admin')];

router.get('/me', verifyToken, asyncHandler(progressController.getMe));
router.get('/me/daily', verifyToken, asyncHandler(progressController.getDailyProgress));
router.put('/me/goal', verifyToken, asyncHandler(progressController.setDailyGoal));
router.get('/me/activity', verifyToken, asyncHandler(progressController.getMonthlyActivity));
router.get('/me/courses/:courseId', verifyToken, asyncHandler(progressController.getCourseProgress));
router.get('/leaderboard', verifyToken, asyncHandler(progressController.getLeaderboard));
router.post('/me/hearts/refill', verifyToken, asyncHandler(progressController.refillHeart));
router.get('/me/quests', verifyToken, asyncHandler(questController.getMyQuests));
router.post('/me/quests/bonus/claim', verifyToken, asyncHandler(questController.claimPeriodBonus));
router.post('/me/quests/:questId/claim', verifyToken, asyncHandler(questController.claimQuest));
router.get('/shop', verifyToken, asyncHandler(questController.getShop));
router.post('/shop/buy', verifyToken, asyncHandler(questController.buyShopItem));

router.get('/stats', ...adminOnly, asyncHandler(progressController.getStats));
router.get('/stats/timeseries', ...adminOnly, asyncHandler(progressController.getStatsTimeseries));
router.get('/users/:id/overview', ...adminOnly, asyncHandler(progressController.getUserOverview));
router.post('/users/:id/grant', ...adminOnly, asyncHandler(progressController.grantUserRewards));
router.get('/achievements', ...adminOnly, asyncHandler(achievementController.listAchievements));
router.get('/achievements/:achievementId', ...adminOnly, asyncHandler(achievementController.getAchievement));
router.post('/achievements', ...adminOnly, asyncHandler(achievementController.createAchievement));
router.put('/achievements/:achievementId', ...adminOnly, asyncHandler(achievementController.updateAchievement));
router.delete('/achievements/:achievementId', ...adminOnly, asyncHandler(achievementController.deleteAchievement));
router.get('/quests', ...adminOnly, asyncHandler(questController.listQuests));
router.post('/quests', ...adminOnly, asyncHandler(questController.createQuest));
router.put('/quests/:questId', ...adminOnly, asyncHandler(questController.updateQuest));
router.delete('/quests/:questId', ...adminOnly, asyncHandler(questController.deleteQuest));

module.exports = router;
