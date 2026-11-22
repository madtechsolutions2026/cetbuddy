const express = require('express');
const router = express.Router();
const controller = require('./admin.auth.controller');

router.post('/login', controller.login);

module.exports = router;
