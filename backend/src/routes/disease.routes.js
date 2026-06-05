'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.get('/',    c.getAllDiseases);
router.get('/:id', c.getDisease);
router.post('/',   authenticate, authorize('admin'), c.createDisease);
router.put('/:id', authenticate, authorize('admin'), c.updateDisease);
router.delete('/:id', authenticate, authorize('admin'), c.deleteDisease);

module.exports = router;