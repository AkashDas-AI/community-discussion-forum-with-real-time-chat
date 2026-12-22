/**
 * Single-server in-memory presence and typing tracker.
 *
 * NOTE: For multi-instance horizontal scaling in a future phase, replace this
 * in-memory store with a shared adapter (e.g., Redis Pub/Sub + @socket.io/redis-adapter).
 */

const userSockets = new Map(); // userId -> Set<socketId>
const activeTyping = new Map(); // conversationKey -> Set<userId>
const typingThrottle = new Map(); // `${conversationKey}:${userId}` -> lastTimestampMs

const TYPING_THROTTLE_MS = 400;

export function addUserConnection(userId, socketId) {
  const uid = String(userId);
  const sid = String(socketId);

  let sockets = userSockets.get(uid);
  const wasOnline = Boolean(sockets && sockets.size > 0);
  if (!sockets) {
    sockets = new Set();
    userSockets.set(uid, sockets);
  }
  sockets.add(sid);

  return {
    isFirstConnection: !wasOnline,
    connectionCount: sockets.size,
  };
}

export function removeUserConnection(userId, socketId) {
  const uid = String(userId);
  const sid = String(socketId);

  const sockets = userSockets.get(uid);
  if (!sockets) {
    return { isLastConnection: false, connectionCount: 0 };
  }

  sockets.delete(sid);
  if (sockets.size === 0) {
    userSockets.delete(uid);
    return { isLastConnection: true, connectionCount: 0 };
  }

  return { isLastConnection: false, connectionCount: sockets.size };
}

export function isUserOnline(userId) {
  const sockets = userSockets.get(String(userId));
  return Boolean(sockets && sockets.size > 0);
}

export function getOnlineUserIds() {
  return [...userSockets.keys()];
}

export function shouldEmitTypingStart(conversationKey, userId, nowMs = Date.now()) {
  const key = `${conversationKey}:${userId}`;
  const lastMs = typingThrottle.get(key) || 0;
  if (nowMs - lastMs < TYPING_THROTTLE_MS) {
    return false;
  }
  typingThrottle.set(key, nowMs);

  let users = activeTyping.get(conversationKey);
  if (!users) {
    users = new Set();
    activeTyping.set(conversationKey, users);
  }
  users.add(String(userId));
  return true;
}

export function stopTyping(conversationKey, userId) {
  const uid = String(userId);
  typingThrottle.delete(`${conversationKey}:${uid}`);

  const users = activeTyping.get(conversationKey);
  if (!users) return false;
  const removed = users.delete(uid);
  if (users.size === 0) {
    activeTyping.delete(conversationKey);
  }
  return removed;
}

export function clearUserTyping(userId) {
  const uid = String(userId);
  const clearedConversations = [];

  for (const [conversationKey, users] of activeTyping.entries()) {
    if (users.delete(uid)) {
      clearedConversations.push(conversationKey);
      typingThrottle.delete(`${conversationKey}:${uid}`);
      if (users.size === 0) {
        activeTyping.delete(conversationKey);
      }
    }
  }

  return clearedConversations;
}

export function resetPresenceForTesting() {
  userSockets.clear();
  activeTyping.clear();
  typingThrottle.clear();
}
