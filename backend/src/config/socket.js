'use strict';
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

let io;
const online = new Map();

const initSocketIO = (server) => {
  io = new Server(server, {
    cors: {
      origin: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(','),
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 30000,
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const d = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = d.id;
      socket.role = d.role;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const uid = socket.userId;
    if (!online.has(uid)) online.set(uid, new Set());
    online.get(uid).add(socket.id);
    socket.join(`u:${uid}`);
    socket.join(`r:${socket.role}`);
    logger.debug(`WS connected uid=${uid} sid=${socket.id}`);

    socket.on('join:farm', (fid) => socket.join(`farm:${fid}`));
    socket.on('disconnect', () => {
      online.get(uid)?.delete(socket.id);
      if (!online.get(uid)?.size) online.delete(uid);
    });
    socket.emit('ready', { ts: new Date().toISOString() });
  });
};

const toUser = (uid, ev, data) => io?.to(`u:${uid}`).emit(ev, data);
const toRole = (role, ev, data) => io?.to(`r:${role}`).emit(ev, data);
const toAll  = (ev, data) => io?.emit(ev, data);
const toFarm = (fid, ev, data) => io?.to(`farm:${fid}`).emit(ev, data);
const isOnline = (uid) => online.has(uid);

module.exports = { initSocketIO, toUser, toRole, toAll, toFarm, isOnline };