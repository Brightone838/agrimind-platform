'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth.middleware');
const { upload } = require('../services/upload.service');

router.get('/',    optionalAuth, c.getProducts);
router.get('/:id', optionalAuth, c.getProduct);
router.post('/',   authenticate, authorize('farmer','admin'), upload.array('images', 5), c.createProduct);
router.put('/:id', authenticate, c.updateProduct);
router.delete('/:id', authenticate, c.deleteProduct);

module.exports = router;