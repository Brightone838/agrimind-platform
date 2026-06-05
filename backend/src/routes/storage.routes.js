'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.get('/',    authenticate, c.getStorages);
router.post('/',   authenticate, c.createStorage);
router.put('/:id', authenticate, c.updateStorage);

module.exports = router;