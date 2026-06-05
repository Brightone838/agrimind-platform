'use strict';
const { sequelize } = require('../config/database');
const logger = require('../utils/logger');

const runMigrations = async () => {
  try {
    await sequelize.sync({ alter: process.env.NODE_ENV === 'development' });
    logger.info('DB sync complete');
  } catch (e) {
    logger.error('Migration error:', e);
    throw e;
  }
};

module.exports = { runMigrations };

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}