const progressService = require('../services/progress.service');

async function getMyQuests(req, res) {
  const data = await progressService.getMyQuests(req.user.id, req.query.period);
  res.json({ success: true, data, message: 'Nhiệm vụ đã được tải.' });
}

async function claimQuest(req, res) {
  const data = await progressService.claimQuest(
    req.user.id,
    req.params.questId,
    req.query.period,
    req.query.period_key,
  );
  res.json({ success: true, data, message: 'Mở rương nhiệm vụ thành công!' });
}

async function claimPeriodBonus(req, res) {
  const data = await progressService.claimPeriodBonus(req.user.id, req.body.period);
  res.json({ success: true, data, message: 'Mở rương thưởng cả kỳ thành công!' });
}

async function getShop(req, res) {
  const data = await progressService.getShop(req.user.id);
  res.json({ success: true, data, message: 'Cửa hàng đã được tải.' });
}

async function buyShopItem(req, res) {
  const data = await progressService.buyShopItem(req.user.id, req.body.item_code);
  res.json({ success: true, data, message: 'Mua vật phẩm thành công!' });
}

async function listQuests(req, res) {
  const data = await progressService.listQuests(req.query.search);
  res.json({ success: true, data, message: 'Quest list retrieved' });
}

async function createQuest(req, res) {
  const data = await progressService.createQuest(req.body);
  res.status(201).json({ success: true, data, message: 'Quest created' });
}

async function updateQuest(req, res) {
  const data = await progressService.updateQuest(req.params.questId, req.body);
  res.json({ success: true, data, message: 'Quest updated' });
}

async function deleteQuest(req, res) {
  const data = await progressService.deleteQuest(req.params.questId);
  res.json({ success: true, data, message: 'Quest deleted' });
}

module.exports = {
  getMyQuests,
  claimQuest,
  claimPeriodBonus,
  getShop,
  buyShopItem,
  listQuests,
  createQuest,
  updateQuest,
  deleteQuest,
};
