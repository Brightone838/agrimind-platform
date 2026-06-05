'use strict';
const cloudinary = require('cloudinary').v2;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const uploadToCloudinary = (buffer, folder, filename) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `agrimind/${folder}`, public_id: filename, resource_type: 'image',
        transformation: [{ quality: 'auto:good' }, { fetch_format: 'auto' }] },
      (error, result) => {
        if (error) reject(error);
        else resolve({ url: result.secure_url, key: result.public_id, provider: 'cloudinary' });
      }
    );
    stream.end(buffer);
  });
};

const uploadToCloud = async (file, folder = 'general') => {
  const filename = uuidv4();
  const buffer = file.buffer || require('fs').readFileSync(file.path);
  return uploadToCloudinary(buffer, folder, filename);
};

const deleteFromCloud = async (key) => {
  try { await cloudinary.uploader.destroy(key); }
  catch (err) { logger.error('Cloud delete failed:', err.message); }
};

const multer = require('multer');
const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  const allowed = (process.env.ALLOWED_IMAGE_TYPES || 'image/jpeg,image/png,image/webp').split(',');
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error(`Invalid file type. Allowed: ${allowed.join(', ')}`), false);
};

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, files: 5 },
  fileFilter,
});

module.exports = { uploadToCloud, deleteFromCloud, upload };