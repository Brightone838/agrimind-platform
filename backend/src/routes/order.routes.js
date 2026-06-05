'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.post('/',         authenticate, c.createOrder);
router.get('/',          authenticate, c.getOrders);
router.get('/:id',       authenticate, c.getOrder);
router.patch('/:id/status', authenticate, c.updateOrderStatus);
router.delete('/:id',    authenticate, c.cancelOrder);

module.exports = router;