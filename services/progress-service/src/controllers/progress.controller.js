const progressService = require('../services/progress.service');
const { AppError } = require('../middlewares/errorHandler');

async function getMe(req, res) {
  const data = await progressService.getMe(req.user.id);
  res.json({ success: true, data, message: 'Progress retrieved' });
}

async function getDailyProgress(req, res) {
  const data = await progressService.getDailyProgress(req.user.id);
  res.json({ success: true, data, message: 'Daily progress retrieved' });
}

async function setDailyGoal(req, res) {
  const data = await progressService.setDailyGoal(req.user.id, req.body.daily_goal_xp);
  res.json({ success: true, data, message: 'Daily goal updated' });
}

async function getMonthlyActivity(req, res) {
  const data = await progressService.getMonthlyActivity(req.user.id, req.query.month);
  res.json({ success: true, data, message: 'Monthly activity retrieved' });
}

async function getCourseProgress(req, res) {
  const courseId = progressService.parseId(req.params.courseId, 'Course id');
  const data = await progressService.getCourseProgress(req.user.id, courseId);
  res.json({ success: true, data, message: 'Course progress retrieved' });
}

async function getLeaderboard(req, res) {
  const period = req.query.period || 'all';
  const data = await progressService.getLeaderboard(req.user.id, period);
  res.json({ success: true, data, message: 'Leaderboard retrieved' });
}

async function refillHeart(req, res) {
  const method = req.body.method || 'wait';
  if (method !== 'wait' && method !== 'xp') {
    throw new AppError(400, 'method must be wait or xp');
  }
  const data = await progressService.refillHeart(req.user.id, method);
  res.json({
    success: true,
    data,
    message: method === 'xp' ? 'Heart refilled' : 'Heart regeneration checked',
  });
}

async function getStats(req, res) {
  const data = await progressService.getAdminStats();
  res.json({ success: true, data, message: 'Statistics retrieved' });
}

async function getStatsTimeseries(req, res) {
  const days = req.query.days === undefined ? 14 : Number(req.query.days);
  const data = await progressService.getAdminTimeseries(days);
  res.json({ success: true, data, message: 'Statistics time series retrieved' });
}

async function getUserOverview(req, res) {
  const data = await progressService.getUserOverview(req.params.id);
  res.json({ success: true, data, message: 'User overview retrieved' });
}

async function grantUserRewards(req, res) {
  const data = await progressService.grantUserRewards(req.user.id, req.params.id, req.body);
  res.json({ success: true, data, message: 'Đã tặng phần thưởng cho người dùng.' });
}

module.exports = {
  getMe,
  getDailyProgress,
  setDailyGoal,
  getMonthlyActivity,
  getCourseProgress,
  getLeaderboard,
  refillHeart,
  getStats,
  getStatsTimeseries,
  getUserOverview,
  grantUserRewards,
};
