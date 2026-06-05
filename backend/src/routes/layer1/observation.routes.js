'use strict';
/**
 * LAYER 1: OBSERVATION ROUTES
 * All data sources endpoints - The Machine sees everything
 * 
 * @swagger
 * tags:
 *   name: Layer 1 - Observation
 *   description: Satellite, Government, Market, Drone, and Research data collection
 */

const router = require('express').Router();
const { authenticate, authorize } = require('../../middleware/auth.middleware');

const satelliteService = require('../../services/layer1/satellite.service');
const governmentService = require('../../services/layer1/government.service');
const marketPriceService = require('../../services/layer1/marketPrice.service');
const droneService = require('../../services/layer1/drone.service');
const researchService = require('../../services/layer1/research.service');

// ============================================================
// SATELLITE OBSERVATION
// ============================================================

/**
 * @swagger
 * /observation/satellite/ndvi:
 *   get:
 *     summary: Get NDVI crop health data from Sentinel-2 satellite
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: lat
 *         in: query
 *         required: true
 *         schema:
 *           type: number
 *           example: -0.3031
 *         description: Latitude of farm
 *       - name: lon
 *         in: query
 *         required: true
 *         schema:
 *           type: number
 *           example: 36.0800
 *         description: Longitude of farm
 *       - name: date
 *         in: query
 *         schema:
 *           type: string
 *           format: date
 *         description: Acquisition date (optional)
 *       - name: farmId
 *         in: query
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Farm ID to store record
 *     responses:
 *       200:
 *         description: NDVI data retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/NDVIData'
 */
router.get('/satellite/ndvi', authenticate, async (req, res) => {
    const { lat, lon, date, farmId } = req.query;
    const result = await satelliteService.getNDVI(lat, lon, date, farmId);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/satellite/history/{farmId}:
 *   get:
 *     summary: Get historical NDVI data for a farm
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: farmId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - name: days
 *         in: query
 *         schema:
 *           type: integer
 *           default: 30
 *     responses:
 *       200:
 *         description: Historical NDVI data retrieved
 */
router.get('/satellite/history/:farmId', authenticate, async (req, res) => {
    const { days = 30 } = req.query;
    const result = await satelliteService.getFarmNDVIHistory(req.params.farmId, days);
    res.json({ success: true, data: result });
});

// ============================================================
// GOVERNMENT DATA (KALRO, MoA)
// ============================================================

/**
 * @swagger
 * /observation/government/advisories:
 *   get:
 *     summary: Get KALRO agricultural advisories
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: county
 *         in: query
 *         schema:
 *           type: string
 *           example: Nakuru
 *         description: Filter by county
 *       - name: crop
 *         in: query
 *         schema:
 *           type: string
 *           example: Maize
 *         description: Filter by crop type
 *     responses:
 *       200:
 *         description: Advisories retrieved
 */
router.get('/government/advisories', authenticate, async (req, res) => {
    const { county, crop } = req.query;
    const result = await governmentService.fetchKALROAdvisories(county, crop);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/government/county/{county}:
 *   get:
 *     summary: Get county agricultural statistics
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: county
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - name: year
 *         in: query
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: County statistics retrieved
 */
router.get('/government/county/:county', authenticate, async (req, res) => {
    const { year } = req.query;
    const result = await governmentService.getCountyStatistics(req.params.county, year);
    res.json({ success: true, data: result });
});

// ============================================================
// MARKET PRICES (LIVE)
// ============================================================

/**
 * @swagger
 * /observation/market/live:
 *   get:
 *     summary: Get live market prices
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: city
 *         in: query
 *         schema:
 *           type: string
 *           enum: [Nairobi, Kisumu, Mombasa, Nakuru, Eldoret]
 *         description: Market city
 *       - name: crop
 *         in: query
 *         schema:
 *           type: string
 *           example: maize
 *         description: Filter by crop type
 *       - name: days
 *         in: query
 *         schema:
 *           type: integer
 *           default: 7
 *     responses:
 *       200:
 *         description: Market prices retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/MarketPrice'
 */
router.get('/market/live', authenticate, async (req, res) => {
    const { city, crop, days } = req.query;
    if (city) {
        const result = await marketPriceService.fetchLiveMarketPrices(city);
        res.json({ success: true, data: result });
    } else if (crop) {
        const result = await marketPriceService.getMarketPrices(crop, null, days);
        res.json({ success: true, data: result });
    } else {
        const result = await marketPriceService.fetchLiveMarketPrices();
        res.json({ success: true, data: result });
    }
});

/**
 * @swagger
 * /observation/market/best/{crop}:
 *   get:
 *     summary: Get best market for a crop
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: crop
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Best market identified
 */
router.get('/market/best/:crop', authenticate, async (req, res) => {
    const result = await marketPriceService.getBestMarket(req.params.crop);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/market/ingest:
 *   post:
 *     summary: Ingest market prices (Admin only)
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Market prices ingested
 */
router.post('/market/ingest', authenticate, authorize('admin'), async (req, res) => {
    const result = await marketPriceService.ingestMarketPrices();
    res.json({ success: true, message: 'Market prices ingested', data: result });
});

// ============================================================
// DRONE IMAGERY
// ============================================================

/**
 * @swagger
 * /observation/drone/process:
 *   post:
 *     summary: Process drone imagery
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - imageUrl
 *               - farmId
 *             properties:
 *               imageUrl:
 *                 type: string
 *               farmId:
 *                 type: string
 *                 format: uuid
 *               metadata:
 *                 type: object
 *     responses:
 *       200:
 *         description: Drone image processed
 */
router.post('/drone/process', authenticate, async (req, res) => {
    const { imageUrl, farmId, metadata } = req.body;
    const result = await droneService.processDroneImage(imageUrl, farmId, metadata);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/drone/mission:
 *   post:
 *     summary: Schedule a drone mission
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - farmId
 *               - missionData
 *             properties:
 *               farmId:
 *                 type: string
 *               missionData:
 *                 type: object
 *     responses:
 *       200:
 *         description: Mission scheduled
 */
router.post('/drone/mission', authenticate, async (req, res) => {
    const { farmId, missionData } = req.body;
    const result = await droneService.scheduleMission(farmId, missionData);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/drone/history/{farmId}:
 *   get:
 *     summary: Get drone imagery history
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: farmId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - name: days
 *         in: query
 *         schema:
 *           type: integer
 *           default: 30
 *     responses:
 *       200:
 *         description: Drone history retrieved
 */
router.get('/drone/history/:farmId', authenticate, async (req, res) => {
    const { days = 30 } = req.query;
    const result = await droneService.getFarmDroneHistory(req.params.farmId, days);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/drone/missions/{farmId}:
 *   get:
 *     summary: Get drone missions
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: farmId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Missions retrieved
 */
router.get('/drone/missions/:farmId', authenticate, async (req, res) => {
    const { status } = req.query;
    const result = await droneService.getDroneMissions(req.params.farmId, status);
    res.json({ success: true, data: result });
});

// ============================================================
// RESEARCH PAPERS
// ============================================================

/**
 * @swagger
 * /observation/research/search:
 *   get:
 *     summary: Search agricultural research papers
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: q
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *         description: Search query
 *       - name: category
 *         in: query
 *         schema:
 *           type: string
 *       - name: crop
 *         in: query
 *         schema:
 *           type: string
 *       - name: minConfidence
 *         in: query
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Research papers found
 */
router.get('/research/search', authenticate, async (req, res) => {
    const { q, category, crop, minConfidence } = req.query;
    const result = await researchService.searchPapers(q, { category, crop_type: crop, min_confidence: minConfidence });
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/research/crop/{cropType}:
 *   get:
 *     summary: Get research papers by crop
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: cropType
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Papers retrieved
 */
router.get('/research/crop/:cropType', authenticate, async (req, res) => {
    const { limit = 10 } = req.query;
    const result = await researchService.getPapersByCrop(req.params.cropType, limit);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/research/disease/{diseaseName}:
 *   get:
 *     summary: Get research papers by disease
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: diseaseName
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Papers retrieved
 */
router.get('/research/disease/:diseaseName', authenticate, async (req, res) => {
    const { limit = 10 } = req.query;
    const result = await researchService.getPapersByDisease(req.params.diseaseName, limit);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/research/recommendations:
 *   get:
 *     summary: Get verified research recommendations
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - name: crop
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *       - name: disease
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Recommendations retrieved
 */
router.get('/research/recommendations', authenticate, async (req, res) => {
    const { crop, disease } = req.query;
    const result = await researchService.getVerifiedRecommendations(crop, disease);
    res.json({ success: true, data: result });
});

/**
 * @swagger
 * /observation/research/ingest:
 *   post:
 *     summary: Ingest research paper (Admin only)
 *     tags: [Layer 1 - Observation]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - authors
 *             properties:
 *               title:
 *                 type: string
 *               authors:
 *                 type: array
 *                 items:
 *                   type: string
 *               abstract:
 *                 type: string
 *               doi:
 *                 type: string
 *     responses:
 *       200:
 *         description: Paper ingested
 */
router.post('/research/ingest', authenticate, authorize('admin'), async (req, res) => {
    const result = await researchService.ingestPaper(req.body);
    res.json({ success: true, data: result });
});

module.exports = router;