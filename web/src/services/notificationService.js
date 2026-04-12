import api from './api';

/**
 * Fetch paginated notifications for the authenticated user.
 */
export const fetchNotifications = (page = 1, limit = 20) =>
  api.get('/notifications', { params: { page, limit } });

/**
 * Fetch the number of unread notifications.
 */
export const fetchUnreadCount = () =>
  api.get('/notifications/unread-count');

/**
 * Mark a single notification as read.
 */
export const markNotificationRead = (id) =>
  api.patch(`/notifications/${id}/read`);

/**
 * Mark all notifications as read.
 */
export const markAllNotificationsRead = () =>
  api.patch('/notifications/read-all');

/**
 * Delete a single notification.
 */
export const deleteNotification = (id) =>
  api.delete(`/notifications/${id}`);

/**
 * Clear (delete) all notifications.
 */
export const clearAllNotifications = () =>
  api.delete('/notifications/clear-all');
