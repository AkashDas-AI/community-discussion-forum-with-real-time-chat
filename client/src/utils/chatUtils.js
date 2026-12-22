export const MESSAGE_CONTENT_MAX = 4000;
export const MESSAGES_PAGE_LIMIT = 30;
export const TYPING_STOP_DELAY_MS = 1800;
export const DELETED_MESSAGE_PLACEHOLDER = 'This message was deleted';

const STATUS_RANK = {
  failed: -1,
  pending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
};

export function deriveSocketUrl(apiUrl = 'http://localhost:5000/api/v1') {
  const raw = String(apiUrl || '').trim();
  if (!raw) return 'http://localhost:5000';
  try {
    return new URL(raw).origin;
  } catch {
    return 'http://localhost:5000';
  }
}

export function generateClientMessageId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function validateMessageContent(rawContent = '') {
  const content = String(rawContent ?? '').trim();
  if (!content) {
    return { isValid: false, error: 'Please enter a message before sending.', content };
  }
  if (content.length > MESSAGE_CONTENT_MAX) {
    return {
      isValid: false,
      error: `Message cannot exceed ${MESSAGE_CONTENT_MAX} characters.`,
      content,
    };
  }
  return { isValid: true, error: '', content };
}

function getStatusRank(status) {
  return STATUS_RANK[status] ?? 0;
}

export function sortMessagesChronologically(messages = []) {
  return [...messages].sort((a, b) => {
    const timeA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeA !== timeB) return timeA - timeB;
    return String(a?.id || a?.clientMessageId || '').localeCompare(
      String(b?.id || b?.clientMessageId || '')
    );
  });
}

function resolveNonRegressingStatus(existingStatus, incomingStatus) {
  if (!existingStatus) return incomingStatus || 'sent';
  if (!incomingStatus) return existingStatus;
  if (existingStatus === 'failed' && incomingStatus === 'pending') {
    return 'pending';
  }
  return getStatusRank(incomingStatus) >= getStatusRank(existingStatus)
    ? incomingStatus
    : existingStatus;
}

export function mergeMessage(existing = [], incoming) {
  if (!incoming) return existing;

  const matchIndex = existing.findIndex(
    (msg) =>
      (incoming.id && msg.id && String(msg.id) === String(incoming.id)) ||
      (incoming.clientMessageId &&
        msg.clientMessageId &&
        msg.clientMessageId === incoming.clientMessageId)
  );

  if (matchIndex === -1) {
    return sortMessagesChronologically([...existing, incoming]);
  }

  const prev = existing[matchIndex];
  const merged = {
    ...prev,
    ...incoming,
    status: resolveNonRegressingStatus(prev.status, incoming.status),
    deliveredAt: incoming.deliveredAt || prev.deliveredAt || null,
    readAt: incoming.readAt || prev.readAt || null,
  };

  const next = [...existing];
  next[matchIndex] = merged;
  return sortMessagesChronologically(next);
}

export function mergeMessageHistory(existing = [], incoming = []) {
  let result = [...existing];
  for (const msg of incoming) {
    result = mergeMessage(result, msg);
  }
  return result;
}

export function applyDeliveryReceipt(messages = [], receipt) {
  if (!receipt?.messageId) return messages;
  return messages.map((msg) => {
    if (String(msg.id) !== String(receipt.messageId)) return msg;
    const nextStatus = resolveNonRegressingStatus(msg.status, 'delivered');
    if (nextStatus === msg.status && msg.deliveredAt) return msg;
    return {
      ...msg,
      status: nextStatus,
      deliveredAt: receipt.deliveredAt || msg.deliveredAt || null,
    };
  });
}

export function applyReadReceipt(messages = [], receipt, currentUserId) {
  if (!receipt?.readerId || !currentUserId) return messages;
  return messages.map((msg) => {
    if (
      String(msg.senderId) === String(currentUserId) &&
      String(msg.recipientId) === String(receipt.readerId) &&
      msg.status !== 'read' &&
      msg.status !== 'pending' &&
      msg.status !== 'failed'
    ) {
      return {
        ...msg,
        status: 'read',
        readAt: receipt.readAt || msg.readAt || null,
        deliveredAt: msg.deliveredAt || receipt.readAt || null,
      };
    }
    return msg;
  });
}

export function updateConversationPresence(conversations = [], presence) {
  if (!presence?.userId) return conversations;
  let changed = false;
  const next = conversations.map((conv) => {
    if (String(conv.peer?.id) !== String(presence.userId)) return conv;
    if (
      Boolean(conv.peer?.isOnline) === Boolean(presence.isOnline) &&
      (conv.peer?.lastSeenAt || null) === (presence.lastSeenAt || null)
    ) {
      return conv;
    }
    changed = true;
    return {
      ...conv,
      peer: {
        ...conv.peer,
        isOnline: Boolean(presence.isOnline),
        lastSeenAt: presence.lastSeenAt || conv.peer?.lastSeenAt || null,
      },
    };
  });
  return changed ? next : conversations;
}

export function updateConversationWithMessage(
  conversations = [],
  message,
  currentUserId,
  activeConversationKey
) {
  if (!message?.conversationKey) return conversations;
  const idx = conversations.findIndex(
    (c) => c.conversationKey === message.conversationKey
  );
  if (idx === -1) return conversations;

  const target = conversations[idx];
  const isIncoming = String(message.senderId) !== String(currentUserId);
  const isActive = message.conversationKey === activeConversationKey;

  const updated = {
    ...target,
    lastMessage: message,
    unreadCount:
      isIncoming && !isActive ? (target.unreadCount || 0) + 1 : target.unreadCount || 0,
  };

  return [updated, ...conversations.slice(0, idx), ...conversations.slice(idx + 1)];
}

export function clearConversationUnread(conversations = [], conversationKey) {
  return conversations.map((conv) =>
    conv.conversationKey === conversationKey && conv.unreadCount > 0
      ? { ...conv, unreadCount: 0 }
      : conv
  );
}

export function upsertConversation(conversations = [], incoming) {
  if (!incoming?.conversationKey) return conversations;
  const idx = conversations.findIndex(
    (c) => c.conversationKey === incoming.conversationKey
  );
  if (idx === -1) {
    return [incoming, ...conversations];
  }
  const merged = {
    ...conversations[idx],
    ...incoming,
    peer: incoming.peer || conversations[idx].peer,
  };
  return [merged, ...conversations.slice(0, idx), ...conversations.slice(idx + 1)];
}

export function getMessageStatusLabel(status) {
  switch (status) {
    case 'pending':
      return 'Sending...';
    case 'failed':
      return 'Failed';
    case 'sent':
      return 'Sent';
    case 'delivered':
      return 'Delivered';
    case 'read':
      return 'Read';
    default:
      return '';
  }
}

export function applyEditedMessage(messages = [], updatedMessage) {
  if (!updatedMessage?.id) return messages;
  return messages.map((msg) => {
    if (String(msg.id) !== String(updatedMessage.id) || msg.isDeleted) {
      return msg;
    }
    return {
      ...msg,
      content: updatedMessage.content,
      editedAt: updatedMessage.editedAt || msg.editedAt || null,
      updatedAt: updatedMessage.updatedAt || msg.updatedAt || null,
      status: resolveNonRegressingStatus(msg.status, updatedMessage.status),
    };
  });
}

export function applyDeletedMessage(messages = [], deletedMessage) {
  if (!deletedMessage?.id) return messages;
  return messages.map((msg) => {
    if (String(msg.id) !== String(deletedMessage.id)) return msg;
    return {
      ...msg,
      content: DELETED_MESSAGE_PLACEHOLDER,
      isDeleted: true,
      deletedAt: deletedMessage.deletedAt || msg.deletedAt || null,
      editedAt: null,
      clientMessageId: null,
    };
  });
}

export function updateConversationLastMessage(conversations = [], message) {
  if (!message?.conversationKey || !message?.id) return conversations;
  return conversations.map((conv) => {
    if (conv.conversationKey !== message.conversationKey) return conv;
    if (!conv.lastMessage || String(conv.lastMessage.id) !== String(message.id)) {
      return conv;
    }
    return {
      ...conv,
      lastMessage: {
        ...conv.lastMessage,
        content: message.isDeleted ? DELETED_MESSAGE_PLACEHOLDER : message.content,
        isDeleted: Boolean(message.isDeleted),
        deletedAt: message.isDeleted ? message.deletedAt || null : null,
        editedAt: message.isDeleted ? null : message.editedAt || null,
      },
    };
  });
}
