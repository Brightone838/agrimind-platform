'use strict';
const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticate } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, unique + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Mock disease database
const diseaseDatabase = {
    'Maize': [
        { name: 'Fall Armyworm', confidence: 85, severity: 'high', treatment: 'Apply Coragen 60ml/20L water', organic: 'Neem oil + garlic spray' },
        { name: 'Maize Streak Virus', confidence: 78, severity: 'critical', treatment: 'Remove infected plants immediately', organic: 'Use resistant varieties' },
        { name: 'Northern Leaf Blight', confidence: 82, severity: 'medium', treatment: 'Apply Mancozeb or Azoxystrobin', organic: 'Copper fungicide' },
    ],
    'Tomato': [
        { name: 'Late Blight', confidence: 89, severity: 'high', treatment: 'Apply Ridomil Gold or copper fungicide', organic: 'Copper hydroxide spray' },
        { name: 'Early Blight', confidence: 84, severity: 'medium', treatment: 'Apply Chlorothalonil or Mancozeb', organic: 'Baking soda solution' },
    ],
    'Potato': [
        { name: 'Late Blight', confidence: 91, severity: 'critical', treatment: 'Apply Ridomil Gold immediately', organic: 'Copper hydroxide' },
    ],
    'Kale': [
        { name: 'Diamondback Moth', confidence: 88, severity: 'high', treatment: 'Apply Bacillus thuringiensis (Bt)', organic: 'Neem oil + garlic' },
    ],
    'Beans': [
        { name: 'Bean Rust', confidence: 86, severity: 'medium', treatment: 'Apply sulfur or Mancozeb fungicide', organic: 'Milk spray (1:10 ratio)' },
    ],
};

// Helper function
const sendJson = (res, data, success = true) => res.json({ success, data });

// POST /api/v1/detections - Upload and detect
router.post('/', authenticate, upload.single('image'), async (req, res) => {
    try {
        const { crop_type } = req.body;
        const file = req.file;
        
        if (!file) {
            return res.status(400).json({ success: false, message: 'No image file uploaded' });
        }
        
        const crop = crop_type || 'Unknown';
        const diseases = diseaseDatabase[crop] || diseaseDatabase['Maize'];
        const randomIndex = Math.floor(Math.random() * diseases.length);
        const selected = diseases[randomIndex];
        
        const result = {
            disease_name: selected.name,
            is_healthy: selected.name === 'Healthy',
            confidence: selected.confidence,
            severity: selected.severity,
            treatment: selected.treatment,
            organic_treatment: selected.organic || 'Consult local agrovet'
        };
        
        const imageUrl = `/uploads/${file.filename}`;
        
        res.json({
            success: true,
            data: {
                id: Date.now(),
                crop_type: crop,
                is_healthy: result.is_healthy,
                disease_name: result.disease_name,
                confidence: result.confidence,
                severity: result.severity,
                treatment: result.treatment,
                organic_treatment: result.organic_treatment,
                image_url: imageUrl,
                created_at: new Date().toISOString()
            }
        });
        
    } catch (error) {
        logger.error('Detection error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// GET /api/v1/detections - Get user's detections
router.get('/', authenticate, async (req, res) => {
    sendJson(res, { detections: [], total: 0 });
});

// GET /api/v1/detections/stats - Get detection statistics
router.get('/stats', authenticate, async (req, res) => {
    sendJson(res, { total_scans: 0, healthy_scans: 0, disease_scans: 0, by_crop: {} });
});

// GET /api/v1/detections/:id - Get specific detection
router.get('/:id', authenticate, async (req, res) => {
    sendJson(res, { id: req.params.id, crop_type: 'Unknown', is_healthy: true });
});

module.exports = router;