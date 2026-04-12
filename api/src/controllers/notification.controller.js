const notificationService = require('../services/notification.service');
const AppError = require('../utils/AppError');

/**
 * GET /notifications
 * Get paginated notifications for the authenticated user.
 */
const getNotifications = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;

    const result = await notificationService.getUserNotifications(
      req.user._id,
      page,
      limit
    );

    res.json({
      success: true,
      message: 'Notifications retrieved successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /notifications/unread-count
 * Get the number of unread notifications.
 */
const getUnreadCount = async (req, res, next) => {
  try {
    const count = await notificationService.getUnreadCount(req.user._id);

    res.json({
      success: true,
      data: { unreadCount: count }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /notifications/:id/read
 * Mark a single notification as read.
 */
const markAsRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markAsRead(
      req.params.id,
      req.user._id
    );

    if (!notification) {
      return next(new AppError('Notification not found', 404));
    }

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: notification
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /notifications/read-all
 * Mark all notifications as read for the authenticated user.
 */
const markAllAsRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAllAsRead(req.user._id);

    res.json({
      success: true,
      message: 'All notifications marked as read',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /notifications/:id
 * Delete a single notification.
 */
const deleteNotification = async (req, res, next) => {
  try {
    const result = await notificationService.deleteNotification(
      req.params.id,
      req.user._id
    );

    if (!result) {
      return next(new AppError('Notification not found', 404));
    }

    res.json({
      success: true,
      message: 'Notification deleted'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /notifications/clear-all
 * Delete all notifications for the authenticated user.
 */
const clearAllNotifications = async (req, res, next) => {
  try {
    const result = await notificationService.clearAllNotifications(req.user._id);

    res.json({
      success: true,
      message: 'All notifications cleared',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications
};
