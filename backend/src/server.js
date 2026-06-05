'use strict';
require('dotenv').config();
require('express-async-errors');

const http = require('http');
const app = require('./app');
const { connectDB } = require('./config/database');
const { connectRedis } = require('./config/redis');
const { initSocketIO } = require('./config/socket');
const logger = require('./utils/logger');
// const { runMigrations } = require('./database/migrate');
const { startCronJobs } = require('./utils/cron');

const PORT = parseInt(process.env.PORT) || 5000;

async function start() {
  try {
    await connectDB();
    logger.info('✅ PostgreSQL connected');
    
    // Skip migrations - tables already created manually
    // await runMigrations();
    logger.info('✅ Migrations skipped (tables already exist)');
    
    await connectRedis();
    logger.info('✅ Redis connected');

    const server = http.createServer(app);
    initSocketIO(server);
    logger.info('✅ Socket.IO ready');

    startCronJobs();
    logger.info('✅ Cron jobs started');

    server.listen(PORT, '0.0.0.0', () => {
      logger.info(`🚀 AgriMind API  → http://localhost:${PORT}`);
      logger.info(`📖 API Docs      → http://localhost:${PORT}/api/docs`);
      logger.info(`🌍 Environment   → ${process.env.NODE_ENV}`);
    });

    const shutdown = async (sig) => {
      logger.info(`${sig} — shutting down...`);
      server.close(() => process.exit(0));
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('unhandledRejection', (r) => logger.error('UnhandledRejection:', r));
    process.on('uncaughtException', (e) => { logger.error('UncaughtException:', e); process.exit(1); });
  } catch (err) {
    logger.error('❌ Startup failed:', err);
    process.exit(1);
  }
}

start();