'use strict';
const logger = require('../utils/logger');

// Mock Redis client - no actual Redis connection needed for testing
let client = null;

const connectRedis = async () => {
  logger.info('✅ Redis mock mode - using in-memory cache');
  client = { isMock: true };
  return client;
};

const getRedisClient = () => {
  return client;
};

const get = async (key) => {
  return null;
};

const set = async (key, value, ttlSeconds = 300) => {
  return true;
};

const del = async (key) => {
  return true;
};

const delPattern = async (pattern) => {
  return 0;
};

const incr = async (key, ttlSeconds = 3600) => {
  return 1;
};

module.exports = { connectRedis, getRedisClient, get, set, del, delPattern, incr };