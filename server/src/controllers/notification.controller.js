import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getNotifications(req, res, next) {
  try {
    const { page, limit, unreadOnly } = req.validated?.query || req.query;
    const result = await listNotifications({
      recipientId: req.user.id,
      page,
      limit,
      unreadOnly,
    });

    return sendSuccess(res, {
      statusCode: 200,
      data: { notifications: result.items },
      meta: {
        pagination: result.pagination,
        unreadCount: result.unreadCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUnreadCount(req, res, next) {
  try {
    const unreadCount = await getUnreadNotificationCount(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      data: { unreadCount },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markRead(req, res, next) {
  try {
    const { id } = req.validated?.params || req.params;
    const { notification } = await markNotificationRead({
      notificationId: id,
      recipientId: req.user.id,
    });

    return sendSuccess(res, {
      statusCode: 200,
      data: { notification },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markAllRead(req, res, next) {
  try {
    const result = await markAllNotificationsRead(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
