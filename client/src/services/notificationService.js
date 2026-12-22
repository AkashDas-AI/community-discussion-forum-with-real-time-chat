import api from './api.js';
import { extractApiError } from './authService.js';
import { NOTIFICATION_PAGE_LIMIT } from '../utils/notificationUtils.js';

export function formatNotificationError(
  error,
  fallback = 'Unable to load notifications.'
) {
  const parsed = extractApiError(error, fallback);
  return {
    ...parsed,
    status: error?.response?.status || null,
    isCanceled: error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError',
  };
}

export async function listNotificationsRequest(
  { page = 1, limit = NOTIFICATION_PAGE_LIMIT, unreadOnly = false } = {},
  config = {}
) {
  const { data } = await api.get('/notifications', {
    ...config,
    params: { page, limit, unreadOnly },
  });
  return {
    notifications: data?.data?.notifications || [],
    unreadCount: Number(data?.meta?.unreadCount) || 0,
    pagination: data?.meta?.pagination || {
      page,
      limit,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export async function getUnreadNotificationCountRequest(config = {}) {
  const { data } = await api.get('/notifications/unread-count', config);
  return Number(data?.data?.unreadCount) || 0;
}

export async function markNotificationReadRequest(notificationId) {
  const { data } = await api.patch(
    `/notifications/${encodeURIComponent(notificationId)}/read`
  );
  return data?.data?.notification || null;
}

export async function markAllNotificationsReadRequest() {
  const { data } = await api.patch('/notifications/read-all');
  return data?.data || { modifiedCount: 0, readAt: null };
}
