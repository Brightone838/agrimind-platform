'use strict';
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const { Op } = require('sequelize');
const { User, FarmerProfile } = require('../models');
const { generateTokens, blacklistToken } = require('../middleware/auth.middleware');
const { set, del } = require('../config/redis');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const SALT = 12;

exports.register = async (req, res) => {
  const { email, phone, password, first_name, last_name, role = 'farmer', country = 'KEN', language = 'en' } = req.body;
  const existing = await User.findOne({ where: { [Op.or]: [{ email }, ...(phone ? [{ phone }] : [])] } });
  if (existing) throw new AppError('Email or phone already registered', 409, 'USER_EXISTS');

  const password_hash = await bcrypt.hash(password, SALT);
  const verification_token = uuid().replace(/-/g,'');

  const user = await User.create({ email, phone, password_hash, first_name, last_name, role: ['farmer','buyer'].includes(role) ? role : 'farmer', country, language, verification_token });
  if (user.role === 'farmer') await FarmerProfile.create({ user_id: user.id });

  sendVerificationEmail(user.email, user.first_name, verification_token).catch(e => logger.warn('Email failed:', e.message));

  const tokens = generateTokens(user.id, user.role);
  await user.update({ refresh_token_hash: await bcrypt.hash(tokens.refreshToken, 8) });
  logger.info(`Registered: ${user.email} (${user.role})`);

  res.status(201).json({
    success: true, message: 'Account created. Please verify your email.',
    data: { user: { id: user.id, email: user.email, first_name: user.first_name, last_name: user.last_name, role: user.role }, ...tokens },
  });
};

exports.login = async (req, res) => {
  const { email, phone, password } = req.body;
  const user = await User.findOne({
    where: email ? { email } : { phone },
    attributes: ['id','email','phone','password_hash','first_name','last_name','role','is_active','is_verified','avatar_url','country','language'],
  });
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  if (!user.is_active) throw new AppError('Account deactivated. Contact support.', 403);

  const tokens = generateTokens(user.id, user.role);
  await user.update({ refresh_token_hash: await bcrypt.hash(tokens.refreshToken, 8), last_login: new Date() });
  const u = { id: user.id, email: user.email, phone: user.phone, first_name: user.first_name, last_name: user.last_name, role: user.role, is_verified: user.is_verified, avatar_url: user.avatar_url };
  await set(`user:${user.id}`, u, 300);
  logger.info(`Login: ${user.email}`);
  res.json({ success: true, data: { user: u, ...tokens } });
};

exports.refreshToken = async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new AppError('Refresh token required', 400);
  const jwt = require('jsonwebtoken');
  let decoded;
  try { decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET); }
  catch { throw new AppError('Invalid refresh token', 401); }
  if (decoded.type !== 'refresh') throw new AppError('Invalid token type', 401);
  const user = await User.findOne({ where: { id: decoded.id, is_active: true }, attributes: ['id','role','refresh_token_hash'] });
  if (!user?.refresh_token_hash) throw new AppError('Token not recognized', 401);
  if (!(await bcrypt.compare(refreshToken, user.refresh_token_hash))) throw new AppError('Token mismatch', 401);
  const tokens = generateTokens(user.id, user.role);
  await user.update({ refresh_token_hash: await bcrypt.hash(tokens.refreshToken, 8) });
  res.json({ success: true, data: tokens });
};

exports.logout = async (req, res) => {
  await blacklistToken(req.token);
  await User.update({ refresh_token_hash: null }, { where: { id: req.user.id } });
  await del(`user:${req.user.id}`);
  res.json({ success: true, message: 'Logged out' });
};

exports.verifyEmail = async (req, res) => {
  const user = await User.findOne({ where: { verification_token: req.params.token } });
  if (!user) throw new AppError('Invalid or expired verification link', 400);
  await user.update({ is_verified: true, verification_token: null });
  res.json({ success: true, message: 'Email verified. You can now login.' });
};

exports.forgotPassword = async (req, res) => {
  const user = await User.findOne({ where: { email: req.body.email } });
  if (user) {
    const token = uuid().replace(/-/g,'');
    await user.update({ reset_token: token, reset_token_expires: new Date(Date.now() + 3600000) });
    sendPasswordResetEmail(user.email, user.first_name, token).catch(e => logger.warn('Reset email failed:', e.message));
  }
  res.json({ success: true, message: 'If registered, a reset link has been sent to your email.' });
};

exports.resetPassword = async (req, res) => {
  const user = await User.findOne({ where: { reset_token: req.body.token, reset_token_expires: { [Op.gt]: new Date() } } });
  if (!user) throw new AppError('Invalid or expired reset token', 400);
  await user.update({ password_hash: await bcrypt.hash(req.body.password, SALT), reset_token: null, reset_token_expires: null, refresh_token_hash: null });
  await del(`user:${user.id}`);
  res.json({ success: true, message: 'Password reset. Please login.' });
};

exports.getMe = async (req, res) => {
  const user = await User.findByPk(req.user.id, {
    attributes: { exclude: ['password_hash','refresh_token_hash','verification_token','reset_token','reset_token_expires'] },
    include: [{ model: FarmerProfile, as: 'farmerProfile', required: false }],
  });
  res.json({ success: true, data: { user } });
};

async function sendVerificationEmail(email, name, token) {
  if (!process.env.SENDGRID_API_KEY) return;
  const sg = require('@sendgrid/mail');
  sg.setApiKey(process.env.SENDGRID_API_KEY);
  const url = `${process.env.FRONTEND_URL}/verify-email/${token}`;
  await sg.send({
    to: email,
    from: { email: process.env.EMAIL_FROM || 'noreply@agrimind.ai', name: 'AgriMind' },
    subject: 'Verify your AgriMind account',
    html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto"><div style="background:#16a34a;padding:24px;text-align:center"><h1 style="color:#fff;margin:0">🌿 AgriMind</h1></div><div style="padding:32px"><h2>Welcome, ${name}!</h2><p>Click below to verify your email:</p><a href="${url}" style="display:inline-block;background:#16a34a;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold">Verify Email</a><p style="color:#666;margin-top:24px">Link expires in 24 hours.</p></div></div>`,
  });
}

async function sendPasswordResetEmail(email, name, token) {
  if (!process.env.SENDGRID_API_KEY) return;
  const sg = require('@sendgrid/mail');
  sg.setApiKey(process.env.SENDGRID_API_KEY);
  const url = `${process.env.FRONTEND_URL}/reset-password/${token}`;
  await sg.send({
    to: email,
    from: { email: process.env.EMAIL_FROM || 'noreply@agrimind.ai', name: 'AgriMind' },
    subject: 'Reset your AgriMind password',
    html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto"><div style="background:#16a34a;padding:24px;text-align:center"><h1 style="color:#fff;margin:0">🌿 AgriMind</h1></div><div style="padding:32px"><h2>Hi ${name},</h2><p>Click to reset your password (expires in 1 hour):</p><a href="${url}" style="display:inline-block;background:#ef4444;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold">Reset Password</a></div></div>`,
  });
}