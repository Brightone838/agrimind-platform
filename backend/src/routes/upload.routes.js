'use strict';
const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { upload, uploadToCloud } = require('../services/upload.service');
const { AppError } = require('../middleware/errorHandler');

router.post('/image', authenticate, upload.single('image'), async (req, res) => {
  if (!req.file) throw new AppError('No file provided', 400);
  const result = await uploadToCloud(req.file, 'general');
  res.json({ success: true, data: result });
});

module.exports = router;