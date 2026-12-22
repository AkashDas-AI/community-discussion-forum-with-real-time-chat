import { Notification } from '../models/index.js';
import { getSocketServer } from '../sockets/index.js';
import { AppError } from '../utils/AppError.js';
import { sanitizePublicUser } from '../utils/tokens.js';
import { getUserRoom } from './chat.service.js';

const ACTOR_POPULATE_FIELDS =
  'fullName username role headline bio avatarUrl isOnline lastSeenAt createdAt isDeleted';

const ALLOWED_TYPES = new Set(['comment', 'reply', 'like', 'message', 'community', 'system']);
const ALLOWED_ENTITY_TYPES = new Set(['Discussion', 'Comment', 'Community', 'Message', null]);
const MAX_MESSAGE_LENGTH = 300;

const DELETED_ACTOR_PLACEHOLDER = {
  id: null,
  fullName: 'Deleted User',
  username: 'deleted_user',
  role: 'user',
  headline: '',
  bio: '',
  avatarUrl: '',
  isOnline: false,
  lastSeenAt: null,
  createdAt: null,
};

function normalizeNotificationMessage(raw) {
  const trimmed = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  if (trimmed.length <= MAX_MESSAGE_LENGTH) return trimmed;
  return `${trimmed.slice(0, MAX_MESSAGE_LENGTH - 1).trimEnd()}…`;
}

function safePublicActor(actorDoc) {
  if (!actorDoc || typeof actorDoc !== 'object' || !actorDoc.username || actorDoc.isDeleted) {
    return { ...DELETED_ACTOR_PLACEHOLDER };
  }
  return sanitizePublicUser(actorDoc);
}

export function serializeNotification(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(obj._id || obj.id),
    type: obj.type,
    message: obj.message,
    actor: safePublicActor(obj.actor),
    entityType: obj.entityType ?? null,
    entityId: obj.entityId ? String(obj.entityId) : null,
    isRead: Boolean(obj.isRead),
    readAt: obj.readAt || null,
    createdAt: obj.createdAt || null,
  };
}

function emitToUserRoom(userId, eventName, payload) {
  try {
    const io = getSocketServer();
    if (io && userId) {
      io.to(getUserRoom(userId)).emit(eventName, payload);
    }
  } catch {
    // Delivery failure must never undo persisted notification state
  }
}

export async function createNotification({
  recipientId,
  actorId = null,
  type,
  message,
  entityType = null,
  entityId = null,
}) {
  if (!recipientId) {
    throw new AppError('Notification recipient is required.', 400, 'INVALID_NOTIFICATION');
  }
  if (actorId && String(recipientId) === String(actorId)) {
    return null;
  }
  if (!ALLOWED_TYPES.has(type)) {
    throw new AppError('Invalid notification type.', 400, 'INVALID_NOTIFICATION_TYPE');
  }
  if (!ALLOWED_ENTITY_TYPES.has(entityType)) {
    throw new AppError('Invalid notification entity type.', 400, 'INVALID_ENTITY_TYPE');
  }

  const normalizedMessage = normalizeNotificationMessage(message);
  if (!normalizedMessage) {
    throw new AppError('Notification message is required.', 400, 'INVALID_NOTIFICATION_MESSAGE');
  }

  const created = await Notification.create({
    recipient: recipientId,
    actor: actorId || null,
    type,
    message: normalizedMessage,
    entityType,
    entityId: entityId || null,
    isRead: false,
    readAt: null,
  });

  if (actorId && typeof created.populate === 'function') {
    await created.populate('actor', ACTOR_POPULATE_FIELDS);
  }

  const serialized = serializeNotification(created);
  emitToUserRoom(recipientId, 'notification:new', serialized);
  return serialized;
}

export async function createNotificationSafely(payload) {
  try {
    return await createNotification(payload);
  } catch {
    // Best-effort: notification errors must never fail comment/reply writes
    return null;
  }
}

export async function getUnreadNotificationCount(recipientId) {
  return Notification.countDocuments({
    recipient: recipientId,
    isRead: false,
  });
}

export async function listNotifications({
  recipientId,
  page = 1,
  limit = 15,
  unreadOnly = false,
}) {
  const filter = { recipient: recipientId };
  if (unreadOnly) {
    filter.isRead = false;
  }

  const skip = (page - 1) * limit;

  const [docs, totalItems, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actor', ACTOR_POPULATE_FIELDS)
      .lean(),
    Notification.countDocuments(filter),
    getUnreadNotificationCount(recipientId),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    items: docs.map(serializeNotification),
    unreadCount,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
    },
  };
}

export async function markNotificationRead({ notificationId, recipientId }) {
  const now = new Date();
  const updated = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      recipient: recipientId,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: now,
      },
    },
    { returnDocument: 'after' }
  ).populate('actor', ACTOR_POPULATE_FIELDS);

  if (updated) {
    const serialized = serializeNotification(updated);
    emitToUserRoom(recipientId, 'notification:read', {
      notificationId: serialized.id,
      readAt: serialized.readAt,
    });
    return { notification: serialized, updated: true };
  }

  // Check if notification exists for this recipient and is already read (idempotent)
  const existing = await Notification.findOne({
    _id: notificationId,
    recipient: recipientId,
  })
    .populate('actor', ACTOR_POPULATE_FIELDS)
    .lean();

  if (!existing) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }

  return { notification: serializeNotification(existing), updated: false };
}

export async function markAllNotificationsRead(recipientId) {
  const now = new Date();
  const result = await Notification.updateMany(
    {
      recipient: recipientId,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: now,
      },
    }
  );

  const modifiedCount = result?.modifiedCount ?? 0;
  emitToUserRoom(recipientId, 'notification:all_read', {
    modifiedCount,
    readAt: now,
  });

  return { modifiedCount, readAt: now };
}
