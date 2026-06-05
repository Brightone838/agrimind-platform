'use strict';
const { Sequelize } = require('sequelize');
const logger = require('../utils/logger');

const sequelize = new Sequelize(
  process.env.DATABASE_URL ||
  `postgresql://${process.env.DB_USER || 'agriai_user'}:${process.env.DB_PASSWORD || 'AgriAI_Secure2025!'}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME || 'agriai_db'}`,
  {
    dialect: 'postgres',
    logging: process.env.NODE_ENV === 'development'
      ? (sql) => logger.debug(sql)
      : false,
    pool: {
      max:     parseInt(process.env.DB_POOL_MAX)     || 20,
      min:     parseInt(process.env.DB_POOL_MIN)     || 2,
      acquire: parseInt(process.env.DB_POOL_ACQUIRE) || 30000,
      idle:    parseInt(process.env.DB_POOL_IDLE)    || 10000,
    },
    dialectOptions: {
      ssl: process.env.DB_SSL === 'true'
        ? { require: true, rejectUnauthorized: false }
        : false,
      statement_timeout:       parseInt(process.env.DB_STATEMENT_TIMEOUT) || 30000,
      idle_in_transaction_session_timeout: 60000,
    },
    define: {
      underscored:   true,
      timestamps:    true,
      paranoid:      true,
      createdAt:     'created_at',
      updatedAt:     'updated_at',
      deletedAt:     'deleted_at',
    },
    timezone: '+03:00',
  }
);

const connectDB = async () => {
  await sequelize.authenticate();
  logger.info(`PostgreSQL connected: ${sequelize.config.host || 'via URL'}`);
};

const getRedisClient = () => {
  const { getRedisClient: _get } = require('./redis');
  return _get();
};

module.exports = { sequelize, connectDB, Sequelize };