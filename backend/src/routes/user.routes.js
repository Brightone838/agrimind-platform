'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { upload } = require('../services/upload.service');

router.get('/',    authenticate, authorize('admin'), c.getAllUsers);
router.get('/:id', authenticate, c.getUser);
router.put('/:id', authenticate, upload.single('avatar'), c.updateUser);
router.delete('/:id', authenticate, authorize('admin'), c.deleteUser);
router.get('/:id/farmer-profile',  authenticate, c.getFarmerProfile);
router.put('/:id/farmer-profile',  authenticate, c.updateFarmerProfile);

module.exports = router;