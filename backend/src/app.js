'use strict';
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const logger = require('./utils/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const swaggerSpec = require('./config/swagger');

const app = express();
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const origins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',');
app.use(cors({
  origin: (o, cb) => (!o || origins.includes(o) ? cb(null, true) : cb(new Error('CORS'))),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));

app.use(compression());
app.use(morgan('combined', {
  stream: { write: m => logger.info(m.trim()) },
  skip: r => r.url === '/health',
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use((req, _r, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  next();
});

app.use('/api', rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  skip: r => r.url === '/health',
}));

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { background: #16a34a; }',
  customSiteTitle: 'AgriMind API Docs',
}));

app.get('/health', async (_req, res) => {
  const { sequelize } = require('./config/database');
  const { getRedisClient } = require('./config/redis');
  let db = 'disconnected';
  let redis = 'disconnected';
  try {
    await sequelize.authenticate();
    db = 'connected';
  } catch (e) {}
  try {
    await getRedisClient().ping();
    redis = 'connected';
  } catch (e) {}
  res.json({
    status: 'ok',
    version: '3.0.0',
    services: { db, redis },
    uptime: process.uptime(),
    ts: new Date().toISOString(),
    layers_active: ['observation', 'data_ingestion', 'memory', 'knowledge_graph', 'ai_agents', 'core', 'prediction', 'decision', 'alert_network', 'feedback_loop'],
  });
});

const V = '/api/v1';

// ============================================================
// EXISTING ROUTES
// ============================================================
app.use(`${V}/auth`, require('./routes/auth.routes'));
app.use(`${V}/users`, require('./routes/user.routes'));
app.use(`${V}/farmers`, require('./routes/farmer.routes'));
app.use(`${V}/diseases`, require('./routes/disease.routes'));
app.use(`${V}/detections`, require('./routes/detection.routes'));
app.use(`${V}/crops`, require('./routes/crop.routes'));
app.use(`${V}/marketplace`, require('./routes/marketplace.routes'));
app.use(`${V}/orders`, require('./routes/order.routes'));
app.use(`${V}/payments`, require('./routes/payment.routes'));
app.use(`${V}/weather`, require('./routes/weather.routes'));
app.use(`${V}/storage`, require('./routes/storage.routes'));
app.use(`${V}/notifications`, require('./routes/notification.routes'));
app.use(`${V}/analytics`, require('./routes/analytics.routes'));
app.use(`${V}/admin`, require('./routes/admin.routes'));
app.use(`${V}/upload`, require('./routes/upload.routes'));
app.use(`${V}/soil`, require('./routes/soil.routes'));
app.use(`${V}/iot`, require('./routes/iot.routes'));

// ============================================================
// LAYER 5-8: AI INTELLIGENCE ROUTES
// ============================================================
app.use(`${V}/intelligence`, require('./routes/intelligence.routes'));
app.use(`${V}/feedback`, require('./routes/feedback.routes'));
app.use(`${V}/memory`, require('./routes/memory.routes'));
app.use(`${V}/alerts`, require('./routes/alert.routes'));

// ============================================================
// LAYER 9: VOICE & USSD ROUTES
// ============================================================
const { voiceRouter } = require('./services/voice.service');
const { ussdRouter } = require('./services/ussd.service');
app.use(`${V}/voice`, voiceRouter);
app.use(`${V}/ussd`, ussdRouter);

// ============================================================
// ERROR HANDLERS (MUST BE LAST)
// ============================================================
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;