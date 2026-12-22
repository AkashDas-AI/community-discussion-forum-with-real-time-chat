export const NOTIFICATION_PAGE_LIMIT = 15;
const OBJECT_ID_REGEX = /^[0-9a-f]{24}$/i;

export function getNotificationActorName(actor) {
  return actor?.fullName || actor?.username || 'Deleted User';
}

export function resolveNotificationRoute(notification) {
  if (!notification || notification.entityType !== 'Discussion') {
    return null;
  }
  const entityId = String(notification.entityId || '').trim();
  if (!OBJECT_ID_REGEX.test(entityId)) {
    return null;
  }
  return `/discussions/${entityId}`;
}

function sortNotificationsDesc(list = []) {
  return [...list].sort((a, b) => {
    const timeA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeA !== timeB) return timeB - timeA;
    return String(b?.id || '').localeCompare(String(a?.id || ''));
  });
}

export function mergeNotification(existing = [], incoming) {
  if (!incoming?.id) return existing;
  const idx = existing.findIndex((item) => String(item.id) === String(incoming.id));
  if (idx === -1) {
    return sortNotificationsDesc([incoming, ...existing]);
  }
  const next = [...existing];
  next[idx] = { ...existing[idx], ...incoming };
  return sortNotificationsDesc(next);
}

export function mergeNotificationList(existing = [], incoming = []) {
  let result = [...existing];
  for (const item of incoming) {
    result = mergeNotification(result, item);
  }
  return result;
}

export function applyNotificationRead(notifications = [], payload) {
  const notificationId = payload?.notificationId || payload?.id;
  if (!notificationId) {
    return { notifications, wasUnread: false };
  }
  let wasUnread = false;
  let found = false;
  const next = notifications.map((item) => {
    if (String(item.id) !== String(notificationId)) return item;
    found = true;
    if (!item.isRead) {
      wasUnread = true;
    }
    return {
      ...item,
      isRead: true,
      readAt: payload?.readAt || item.readAt || new Date().toISOString(),
    };
  });
  return {
    notifications: found ? next : notifications,
    wasUnread,
  };
}

export function applyAllNotificationsRead(
  notifications = [],
  readAt = new Date().toISOString()
) {
  return notifications.map((item) =>
    item.isRead ? item : { ...item, isRead: true, readAt: item.readAt || readAt }
  );
}

export function reconcileUnreadCount(currentCount, delta = 0) {
  const base = Number.isFinite(Number(currentCount)) ? Number(currentCount) : 0;
  const next = base + (Number.isFinite(Number(delta)) ? Number(delta) : 0);
  return Math.max(0, Math.floor(next));
}

export function formatUnreadBadge(count) {
  const num = reconcileUnreadCount(count, 0);
  if (num === 0) return '';
  return num > 99 ? '99+' : String(num);
}
