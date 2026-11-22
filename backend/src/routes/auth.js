const express = require('express');
const router = express.Router();

const studentAuthController = require('../modules/student/student.auth.controller');
const studentAuthRoutes = require('../modules/student/student.auth.routes');
const teacherAuthRoutes = require('../modules/teacher/teacher.auth.routes');
const tutorAuthRoutes = require('../modules/tutor/tutor.auth.routes');
const adminAuthRoutes = require('../modules/admin/admin.auth.routes');
const commonAuthRoutes = require('../modules/common/common.auth.routes');

// Legacy default student auth directly at /api/auth/login and /api/auth/register
router.post('/login', studentAuthController.login);
router.post('/register', studentAuthController.register);
router.post('/signup', studentAuthController.register);

// Role-specific sub-routes under /api/auth/* for backward compatibility
router.use('/student', studentAuthRoutes);
router.use('/teacher', teacherAuthRoutes);
router.use('/tutor', tutorAuthRoutes);
router.use('/admin', adminAuthRoutes);

// Common authentication routes (forgot/reset password, me, profile, logout)
router.use('/', commonAuthRoutes);

module.exports = router;
