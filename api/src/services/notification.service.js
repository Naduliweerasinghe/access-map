const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitToUser } = require('../config/websocket');

/**
 * Create a single notification, persist it, and push via WebSocket.
 * Skips creation if actorId === recipientId (no self-notifications).
 */
const createNotification = async (recipientId, type, title, message, data = {}) => {
  // Skip self-notifications
  if (data.userId && data.userId.toString() === recipientId.toString()) {
    return null;
  }

  const notification = await Notification.create({
    recipient: recipientId,
    type,
    title,
    message,
    data
  });

  // Push real-time via WebSocket
  emitToUser(recipientId, 'notification', {
    _id: notification._id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    data: notification.data,
    isRead: notification.isRead,
    createdAt: notification.createdAt
  });

  return notification;
};

/**
 * Create notifications for multiple recipients (e.g., all admins).
 * @param {string[]} recipientIds - Array of user IDs
 */
const createBulkNotifications = async (recipientIds, type, title, message, data = {}) => {
  const notifications = await Promise.all(
    recipientIds.map((recipientId) =>
      createNotification(recipientId, type, title, message, data)
    )
  );
  return notifications.filter(Boolean);
};

/**
 * Notify all admin users.
 */
const notifyAllAdmins = async (type, title, message, data = {}) => {
  const admins = await User.find({ role: 'admin' }).select('_id').lean();
  const adminIds = admins.map((a) => a._id.toString());
  return createBulkNotifications(adminIds, type, title, message, data);
};

/**
 * Get paginated notifications for a user.
 */
const getUserNotifications = async (userId, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find({ recipient: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments({ recipient: userId }),
    Notification.countDocuments({ recipient: userId, isRead: false })
  ]);

  return {
    notifications,
    total,
    unreadCount,
    page,
    limit,
    hasMore: skip + notifications.length < total
  };
};

/**
 * Get unread notification count for a user.
 */
const getUnreadCount = async (userId) => {
  return Notification.countDocuments({ recipient: userId, isRead: false });
};

/**
 * Mark a single notification as read.
 */
const markAsRead = async (notificationId, userId) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { isRead: true },
    { new: true }
  );
  return notification;
};

/**
 * Mark all notifications as read for a user.
 */
const markAllAsRead = async (userId) => {
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { isRead: true }
  );
  return { modifiedCount: result.modifiedCount };
};

/**
 * Delete a single notification.
 */
const deleteNotification = async (notificationId, userId) => {
  const result = await Notification.findOneAndDelete({
    _id: notificationId,
    recipient: userId
  });
  return result;
};

/**
 * Clear (delete) all notifications for a user.
 */
const clearAllNotifications = async (userId) => {
  const result = await Notification.deleteMany({ recipient: userId });
  return { deletedCount: result.deletedCount };
};

module.exports = {
  createNotification,
  createBulkNotifications,
  notifyAllAdmins,
  getUserNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications
};
