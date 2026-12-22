import { Message, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sanitizePublicUser } from '../utils/tokens.js';
import { isValidCanonicalConversationKey } from '../validators/chat.validators.js';
import { isUserOnline } from '../sockets/presence.js';

const OBJECT_ID_REGEX = /^[0-9a-f]{24}$/;
const AUTHOR_POPULATE_FIELDS =
  'fullName username role headline bio avatarUrl isOnline lastSeenAt createdAt isDeleted';

const DELETED_USER_PLACEHOLDER = {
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

export function buildConversationKey(userIdA, userIdB) {
  const a = String(userIdA).trim().toLowerCase();
  const b = String(userIdB).trim().toLowerCase();
  if (!OBJECT_ID_REGEX.test(a) || !OBJECT_ID_REGEX.test(b) || a === b) {
    throw new AppError(
      'Two distinct valid user IDs are required for a conversation.',
      400,
      'INVALID_CONVERSATION_PARTICIPANTS'
    );
  }
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function parseConversationKey(conversationKey) {
  const normalized = String(conversationKey || '').trim().toLowerCase();
  if (!isValidCanonicalConversationKey(normalized)) {
    return null;
  }
  return normalized.split(':');
}

export function getConversationRoom(conversationKey) {
  return `conversation:${conversationKey}`;
}

export function getUserRoom(userId) {
  return `user:${String(userId)}`;
}

export function isConversationParticipant(conversationKey, userId) {
  const participants = parseConversationKey(conversationKey);
  if (!participants) return false;
  return participants.includes(String(userId).toLowerCase());
}

export function assertAuthorizedConversation(conversationKey, userId) {
  const participants = parseConversationKey(conversationKey);
  if (!participants) {
    throw new AppError('Invalid conversation key.', 400, 'INVALID_CONVERSATION_KEY');
  }
  const uid = String(userId).toLowerCase();
  if (!participants.includes(uid)) {
    throw new AppError(
      'You are not authorized to access this conversation.',
      403,
      'FORBIDDEN'
    );
  }
  const recipientId = participants[0] === uid ? participants[1] : participants[0];
  return { participants, recipientId };
}

function safePublicUser(userDoc) {
  if (!userDoc || typeof userDoc !== 'object' || !userDoc.username || userDoc.isDeleted) {
    return { ...DELETED_USER_PLACEHOLDER };
  }
  return sanitizePublicUser(userDoc);
}

export function serializeMessage(messageDoc) {
  if (!messageDoc) return null;
  const obj =
    typeof messageDoc.toObject === 'function' ? messageDoc.toObject() : messageDoc;

  const senderId =
    obj.sender && typeof obj.sender === 'object' ? obj.sender._id || obj.sender.id : obj.sender;
  const recipientId =
    obj.recipient && typeof obj.recipient === 'object'
      ? obj.recipient._id || obj.recipient.id
      : obj.recipient;

  return {
    id: String(obj._id || obj.id),
    conversationKey: obj.conversationKey,
    senderId: senderId ? String(senderId) : null,
    recipientId: recipientId ? String(recipientId) : null,
    sender:
      obj.sender && typeof obj.sender === 'object' && obj.sender.username
        ? safePublicUser(obj.sender)
        : undefined,
    content: obj.content,
    clientMessageId: obj.clientMessageId || null,
    status: obj.status || (obj.readAt ? 'read' : obj.deliveredAt ? 'delivered' : 'sent'),
    deliveredAt: obj.deliveredAt || null,
    readAt: obj.readAt || null,
    createdAt: obj.createdAt || null,
    updatedAt: obj.updatedAt || null,
  };
}

async function ensureActiveRecipient(recipientId) {
  const user = await User.findById(recipientId)
    .select('_id isActive isDeleted')
    .lean();

  if (!user || user.isDeleted || user.isActive === false) {
    throw new AppError('Recipient account is unavailable.', 404, 'RECIPIENT_NOT_FOUND');
  }
  return user;
}

export async function sendMessage({
  conversationKey,
  senderId,
  content,
  clientMessageId,
}) {
  const { recipientId } = assertAuthorizedConversation(conversationKey, senderId);
  await ensureActiveRecipient(recipientId);

  if (clientMessageId) {
    const existing = await Message.findOne({
      conversationKey,
      sender: senderId,
      clientMessageId,
    });
    if (existing) {
      return { message: serializeMessage(existing), duplicate: true };
    }
  }

  try {
    const created = await Message.create({
      conversationKey,
      sender: senderId,
      recipient: recipientId,
      content,
      ...(clientMessageId ? { clientMessageId } : {}),
      status: 'sent',
      deliveredAt: null,
      readAt: null,
    });
    return { message: serializeMessage(created), duplicate: false };
  } catch (err) {
    if (err?.code === 11000 && clientMessageId) {
      const existing = await Message.findOne({
        conversationKey,
        sender: senderId,
        clientMessageId,
      });
      if (existing) {
        return { message: serializeMessage(existing), duplicate: true };
      }
    }
    throw err;
  }
}

export async function markMessageDelivered({ conversationKey, messageId, recipientId }) {
  assertAuthorizedConversation(conversationKey, recipientId);
  const now = new Date();

  // Only advance 'sent' -> 'delivered'; never regress 'read' -> 'delivered'
  const updated = await Message.findOneAndUpdate(
    {
      _id: messageId,
      conversationKey,
      recipient: recipientId,
      status: 'sent',
    },
    {
      $set: {
        status: 'delivered',
        deliveredAt: now,
      },
    },
    { returnDocument: 'after' }
  ).lean();

  if (!updated) {
    return null;
  }

  return {
    messageId: String(updated._id),
    conversationKey,
    senderId: String(updated.sender),
    recipientId: String(updated.recipient),
    status: 'delivered',
    deliveredAt: updated.deliveredAt,
  };
}

export async function markMessagesRead({
  conversationKey,
  recipientId,
  messageIds,
}) {
  const { recipientId: peerId } = assertAuthorizedConversation(
    conversationKey,
    recipientId
  );
  const now = new Date();

  const filter = {
    conversationKey,
    recipient: recipientId,
    status: { $in: ['sent', 'delivered'] },
  };
  if (Array.isArray(messageIds) && messageIds.length > 0) {
    filter._id = { $in: messageIds };
  }

  const result = await Message.updateMany(filter, {
    $set: {
      status: 'read',
      readAt: now,
      deliveredAt: now,
    },
  });

  return {
    conversationKey,
    readerId: String(recipientId),
    peerId,
    modifiedCount: result?.modifiedCount ?? 0,
    readAt: now,
  };
}

export async function listMessages({
  conversationKey,
  userId,
  page = 1,
  limit = 30,
}) {
  assertAuthorizedConversation(conversationKey, userId);

  const filter = { conversationKey };
  const skip = (page - 1) * limit;

  const [docs, totalItems] = await Promise.all([
    Message.find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .populate('sender', AUTHOR_POPULATE_FIELDS),
    Message.countDocuments(filter),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    items: docs.map((doc) => serializeMessage(doc)),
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

export async function getConversationMetadata({
  conversationKey,
  userId,
  onlineCheck = isUserOnline,
}) {
  const { recipientId: peerId } = assertAuthorizedConversation(conversationKey, userId);

  const [peerDoc, lastMessageDoc, unreadCount] = await Promise.all([
    User.findById(peerId).select(AUTHOR_POPULATE_FIELDS).lean(),
    Message.findOne({ conversationKey })
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    Message.countDocuments({
      conversationKey,
      recipient: userId,
      readAt: null,
    }),
  ]);

  const peer = safePublicUser(peerDoc);
  peer.isOnline = peer.id ? Boolean(onlineCheck(peer.id)) : false;

  return {
    conversationKey,
    peer,
    lastMessage: lastMessageDoc ? serializeMessage(lastMessageDoc) : null,
    unreadCount,
  };
}

export async function initiateConversation({
  currentUserId,
  recipientId,
  onlineCheck = isUserOnline,
}) {
  if (String(currentUserId).toLowerCase() === String(recipientId).toLowerCase()) {
    throw new AppError(
      'You cannot start a conversation with yourself.',
      400,
      'INVALID_CONVERSATION_PARTICIPANTS'
    );
  }

  await ensureActiveRecipient(recipientId);
  const conversationKey = buildConversationKey(currentUserId, recipientId);
  return getConversationMetadata({
    conversationKey,
    userId: currentUserId,
    onlineCheck,
  });
}

export async function listConversations({
  userId,
  onlineCheck = isUserOnline,
}) {
  const uid = String(userId);
  const recentMessages = await Message.find({
    $or: [{ sender: uid }, { recipient: uid }],
  })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  const convMap = new Map();
  for (const msg of recentMessages) {
    const key = msg.conversationKey;
    if (!convMap.has(key)) {
      const peerId =
        String(msg.sender) === uid ? String(msg.recipient) : String(msg.sender);
      convMap.set(key, {
        conversationKey: key,
        peerId,
        lastMessage: msg,
        unreadCount: 0,
      });
    }
    if (String(msg.recipient) === uid && !msg.readAt) {
      convMap.get(key).unreadCount += 1;
    }
  }

  const peerIds = [...new Set([...convMap.values()].map((c) => c.peerId))];
  const peerDocs =
    peerIds.length > 0
      ? await User.find({ _id: { $in: peerIds } })
          .select(AUTHOR_POPULATE_FIELDS)
          .lean()
      : [];
  const peerById = new Map(peerDocs.map((doc) => [String(doc._id), doc]));

  return [...convMap.values()].map((entry) => {
    const peer = safePublicUser(peerById.get(entry.peerId));
    peer.isOnline = peer.id ? Boolean(onlineCheck(peer.id)) : false;
    return {
      conversationKey: entry.conversationKey,
      peer,
      lastMessage: serializeMessage(entry.lastMessage),
      unreadCount: entry.unreadCount,
    };
  });
}
