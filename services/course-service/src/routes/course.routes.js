const express = require('express');
const controller = require('../controllers/course.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { optionalVerifyToken, requireRole, verifyToken } = require('../middlewares/auth.middleware');

const router = express.Router();
const adminOnly = [verifyToken, requireRole('admin')];

router.get('/', optionalVerifyToken, asyncHandler(controller.listCourses));
router.get('/units', optionalVerifyToken, asyncHandler(controller.listUnits));
router.get('/units/:unitId', optionalVerifyToken, asyncHandler(controller.getUnit));
router.get('/lessons', optionalVerifyToken, asyncHandler(controller.listLessons));
router.get('/lessons/:lessonId', optionalVerifyToken, asyncHandler(controller.getLesson));
router.get('/:id', optionalVerifyToken, asyncHandler(controller.getCourse));

router.post('/', ...adminOnly, asyncHandler(controller.createCourse));
router.put('/:id', ...adminOnly, asyncHandler(controller.updateCourse));
router.delete('/:id', ...adminOnly, asyncHandler(controller.deleteCourse));

router.post('/:id/units', ...adminOnly, asyncHandler(controller.createUnit));
router.put('/units/:unitId', ...adminOnly, asyncHandler(controller.updateUnit));
router.delete('/units/:unitId', ...adminOnly, asyncHandler(controller.deleteUnit));
router.post('/units/:unitId/lessons', ...adminOnly, asyncHandler(controller.createLesson));
router.put('/lessons/:lessonId', ...adminOnly, asyncHandler(controller.updateLesson));
router.delete('/lessons/:lessonId', ...adminOnly, asyncHandler(controller.deleteLesson));

module.exports = router;
