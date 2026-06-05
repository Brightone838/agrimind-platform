'use strict';
const { Notification } = require('../models');
const { toUser } = require('../config/socket');
const logger = require('../utils/logger');

const createNotification = async ({
  userId, type, title, message,
  data = null, priority = 'medium', channel = ['in_app'],
}) => {
  try {
    const notification = await Notification.create({
      user_id: userId, type, title, message,
      data, priority, channel, sent_at: new Date(),
    });
    toUser(userId, 'notification', {
      id: notification.id, type, title, message, priority, data,
      created_at: notification.created_at,
    });
    return notification;
  } catch (err) {
    logger.error('createNotification error:', err.message);
    return null;
  }
};

const notifyMany = async (userIds, payload) => {
  const promises = userIds.map(id => createNotification({ userId: id, ...payload }));
  return Promise.allSettled(promises);
};

module.exports = { createNotification, notifyMany };