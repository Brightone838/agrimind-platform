'use strict';
/**
 * @swagger
 * tags:
 *   name: Memory - Layer 3
 *   description: Data Lake and historical memory endpoints
 */

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const {
  getFarmerMemorySummary,
  getWeatherHistory,
  getDiseaseHistory,
  getMarketHistory,
  searchKnowledgeBase,
  getKnowledgeArticle,
  getFarmSnapshots,
  getSoilHistory,
  getSensorHistory
} = require('../controllers/memory.controller');

// ============================================================
// FARMER MEMORY
// ============================================================

/**
 * @swagger
 * /memory/farmer/summary:
 *   get:
 *     summary: Get complete farmer memory from Data Lake
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Farmer memory including best crops, soil health, disease history
 */
router.get('/farmer/summary', authenticate, getFarmerMemorySummary);

/**
 * @swagger
 * /memory/farmer/snapshots:
 *   get:
 *     summary: Get farm snapshots over time
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 30
 *       - name: start_date
 *         in: query
 *         schema:
 *           type: string
 *           format: date
 *       - name: end_date
 *         in: query
 *         schema:
 *           type: string
 *           format: date
 */
router.get('/farmer/snapshots', authenticate, getFarmSnapshots);

// ============================================================
// WEATHER MEMORY
// ============================================================

/**
 * @swagger
 * /memory/weather/history:
 *   get:
 *     summary: Get historical weather patterns
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: location
 *         in: query
 *         schema:
 *           type: string
 *       - name: days
 *         in: query
 *         schema:
 *           type: integer
 *           default: 30
 *       - name: months
 *         in: query
 *         schema:
 *           type: integer
 *           default: 12
 */
router.get('/weather/history', authenticate, getWeatherHistory);

// ============================================================
// DISEASE MEMORY
// ============================================================

/**
 * @swagger
 * /memory/disease/history:
 *   get:
 *     summary: Get disease outbreak history
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: county
 *         in: query
 *         schema:
 *           type: string
 *       - name: crop
 *         in: query
 *         schema:
 *           type: string
 *       - name: disease
 *         in: query
 *         schema:
 *           type: string
 *       - name: months
 *         in: query
 *         schema:
 *           type: integer
 *           default: 12
 */
router.get('/disease/history', authenticate, getDiseaseHistory);

// ============================================================
// MARKET MEMORY
// ============================================================

/**
 * @swagger
 * /memory/market/history:
 *   get:
 *     summary: Get market price history
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: crop
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *       - name: market
 *         in: query
 *         schema:
 *           type: string
 *       - name: months
 *         in: query
 *         schema:
 *           type: integer
 *           default: 12
 */
router.get('/market/history', authenticate, getMarketHistory);

// ============================================================
// SOIL MEMORY
// ============================================================

/**
 * @swagger
 * /memory/soil/history:
 *   get:
 *     summary: Get soil reading history
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: field
 *         in: query
 *         schema:
 *           type: string
 *       - name: months
 *         in: query
 *         schema:
 *           type: integer
 *           default: 12
 */
router.get('/soil/history', authenticate, getSoilHistory);

// ============================================================
// SENSOR MEMORY
// ============================================================

/**
 * @swagger
 * /memory/sensor/history:
 *   get:
 *     summary: Get sensor reading history
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: device_id
 *         in: query
 *         schema:
 *           type: string
 *       - name: days
 *         in: query
 *         schema:
 *           type: integer
 *           default: 30
 *       - name: metric
 *         in: query
 *         schema:
 *           type: string
 *           enum: [soil_moisture, soil_ph, temperature, humidity]
 */
router.get('/sensor/history', authenticate, getSensorHistory);

// ============================================================
// KNOWLEDGE BASE
// ============================================================

/**
 * @swagger
 * /memory/knowledge/search:
 *   get:
 *     summary: Search knowledge base
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: q
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *       - name: category
 *         in: query
 *         schema:
 *           type: string
 *           enum: [disease, pest, soil, crop, fertilizer, market]
 *       - name: crop
 *         in: query
 *         schema:
 *           type: string
 *       - name: disease
 *         in: query
 *         schema:
 *           type: string
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 20
 */
router.get('/knowledge/search', authenticate, searchKnowledgeBase);

/**
 * @swagger
 * /memory/knowledge/{id}:
 *   get:
 *     summary: Get knowledge article by ID
 *     tags: [Memory - Layer 3]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 */
router.get('/knowledge/:id', authenticate, getKnowledgeArticle);

module.exports = router;