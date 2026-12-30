const express = require('express');
const {
  changePassword,
  deleteUser,
  getMe,
  listUsers,
  updateMe,
  updateUserRole,
  updateUserStatus,
} = require('../controllers/user.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { requireRole, verifyToken } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/me', verifyToken, asyncHandler(getMe));
router.put('/me', verifyToken, asyncHandler(updateMe));
router.put('/change-password', verifyToken, asyncHandler(changePassword));
router.get('/users', verifyToken, requireRole('admin'), asyncHandler(listUsers));
router.put('/users/:id/role', verifyToken, requireRole('admin'), asyncHandler(updateUserRole));
router.put('/users/:id/status', verifyToken, requireRole('admin'), asyncHandler(updateUserStatus));
router.delete('/users/:id', verifyToken, requireRole('admin'), asyncHandler(deleteUser));

module.exports = router;
