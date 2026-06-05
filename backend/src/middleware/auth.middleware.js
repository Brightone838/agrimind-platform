'use strict';
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { AppError } = require('./errorHandler');
const { get, set, del } = require('../config/redis');
const logger = require('../utils/logger');

const authenticate = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new AppError('Authentication required', 401);
    const token = header.split(' ')[1];

    const blacklisted = await get(`bl:${token}`);
    if (blacklisted) throw new AppError('Token invalidated. Please login again.', 401);

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
      if (e.name === 'TokenExpiredError') throw new AppError('Token expired', 401, 'TOKEN_EXPIRED');
      throw new AppError('Invalid token', 401);
    }

    const cached = await get(`user:${decoded.id}`);
    if (cached) { req.user = cached; req.token = token; return next(); }

    const { User } = require('../models');
    const user = await User.findOne({
      where: { id: decoded.id, is_active: true },
      attributes: ['id','email','phone','first_name','last_name','role','is_verified','avatar_url','country','language'],
    });
    if (!user) throw new AppError('User not found or deactivated', 401);

    const u = user.toJSON();
    await set(`user:${u.id}`, u, 300);
    req.user = u;
    req.token = token;
    next();
  } catch (e) {
    next(e);
  }
};

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new AppError('Not authenticated', 401));
  if (!roles.includes(req.user.role))
    return next(new AppError(`Requires role: ${roles.join(' or ')}`, 403));
  next();
};

const optionalAuth = async (req, _res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      const d = jwt.verify(token, process.env.JWT_SECRET);
      const { User } = require('../models');
      const u = await User.findOne({
        where: { id: d.id, is_active: true },
        attributes: ['id','email','role'],
      });
      if (u) req.user = u.toJSON();
    }
  } catch {}
  next();
};

const generateTokens = (id, role) => ({
  accessToken: jwt.sign(
    { id, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m', issuer: 'agrimind' }
  ),
  refreshToken: jwt.sign(
    { id, role, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d', issuer: 'agrimind' }
  ),
});

const blacklistToken = async (token) => {
  try {
    const d = jwt.decode(token);
    if (d?.exp) {
      const ttl = d.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) await set(`bl:${token}`, 1, ttl);
    }
  } catch (e) {
    logger.warn('Blacklist failed:', e.message);
  }
};

module.exports = { authenticate, authorize, optionalAuth, generateTokens, blacklistToken };