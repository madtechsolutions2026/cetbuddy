const express = require('express');
const router = express.Router();
const controller = require('./student.auth.controller');

// Required routes: POST /register, POST /login
router.post('/register', controller.register);
router.post('/signup', controller.register);
router.post('/login', controller.login);

module.exports = router;
