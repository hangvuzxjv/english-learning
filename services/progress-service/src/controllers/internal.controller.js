const progressService = require('../services/progress.service');

async function completeLesson(req, res) {
  const data = await progressService.completeLesson(req.body);
  res.json({ success: true, data, message: 'Lesson progress recorded' });
}

async function completeReview(req, res) {
  const data = await progressService.completeReview(req.body);
  res.json({ success: true, data, message: 'Review progress recorded' });
}

async function getHearts(req, res) {
  const userId = progressService.parseId(req.params.userId, 'User id');
  const data = await progressService.getInternalHearts(userId);
  res.json({ success: true, data, message: 'Hearts retrieved' });
}

module.exports = { completeLesson, completeReview, getHearts };
