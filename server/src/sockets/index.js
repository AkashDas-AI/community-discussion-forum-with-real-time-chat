import { Server } from 'socket.io';
import { corsOptions } from '../config/cors.js';
import { env } from '../config/env.js';
import {
  assertAuthorizedConversation,
  deleteMessage,
  editMessage,
  getConversationRoom,
  getUserRoom,
  markMessageDelivered,
  markMessagesRead,
  sendMessage,
} from '../services/chat.service.js';
import {
  socketConversationSchema,
  socketDeleteMessageSchema,
  socketDeliveredSchema,
  socketEditMessageSchema,
  socketMarkReadSchema,
  socketSendMessageSchema,
} from '../validators/chat.validators.js';
import { authenticateSocket } from './auth.middleware.js';
import {
  addUserConnection,
  clearUserTyping,
  removeUserConnection,
  shouldEmitTypingStart,
  stopTyping,
} from './presence.js';

let ioInstance = null;

const EVENT_RATE_WINDOW_MS = 10_000;
const EVENT_RATE_MAX = 30;

function createEventRateLimiter() {
  let windowStart = Date.now();
  let count = 0;

  return () => {
    const now = Date.now();
    if (now - windowStart >= EVENT_RATE_WINDOW_MS) {
      windowStart = now;
      count = 0;
    }
    count += 1;
    return count <= EVENT_RATE_MAX;
  };
}

function safeAck(ack, payload) {
  if (typeof ack === 'function') {
    ack(payload);
  }
}

function formatSocketError(err, fallback = 'Socket operation failed.') {
  const code = err?.code || 'SOCKET_ERROR';
  const isOperational = Boolean(err?.isOperational);
  return {
    code,
    message: isOperational ? err.message : fallback,
  };
}

function validateSocketPayload(schema, payload) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid event payload.',
      },
    };
  }
  return { ok: true, data: parsed.data };
}

export function normalizeOrigin(origin) {
  if (typeof origin !== 'string' || !origin.trim()) return '';
  try {
    return new URL(origin.trim()).origin.toLowerCase();
  } catch {
    return '';
  }
}

export function isAllowedSocketOrigin(origin, allowedOrigin = env.clientUrl) {
  const normalizedRequestOrigin = normalizeOrigin(origin);
  const normalizedAllowedOrigin = normalizeOrigin(allowedOrigin);
  if (!normalizedRequestOrigin || !normalizedAllowedOrigin) {
    return false;
  }
  return normalizedRequestOrigin === normalizedAllowedOrigin;
}

export function verifySocketOrigin(req, callback) {
  if (!isAllowedSocketOrigin(req?.headers?.origin)) {
    callback('Origin not allowed.', false);
    return;
  }
  callback(null, true);
}

export function initSocketServer(httpServer) {
  if (ioInstance) {
    return ioInstance;
  }

  const io = new Server(httpServer, {
    cors: corsOptions,
    allowRequest: verifySocketOrigin,
    pingInterval: 25_000,
    pingTimeout: 20_000,
    maxHttpBufferSize: 64 * 1024, // 64KB max packet size
  });

  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const userId = String(user.id);
    const allowEvent = createEventRateLimiter();

    socket.join(getUserRoom(userId));
    const { isFirstConnection } = addUserConnection(userId, socket.id);

    if (isFirstConnection) {
      socket.broadcast.emit('presence:update', {
        userId,
        isOnline: true,
        lastSeenAt: null,
      });
    }

    const emitError = (error, ack) => {
      socket.emit('chat:error', error);
      safeAck(ack, { ok: false, error });
    };

    const guardRateLimit = (ack) => {
      if (!allowEvent()) {
        emitError(
          { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many chat events. Please slow down.' },
          ack
        );
        return false;
      }
      return true;
    };

    socket.on('conversation:join', (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketConversationSchema, payload);
      if (!validated.ok) {
        socket.emit('conversation:rejected', validated.error);
        return safeAck(ack, { ok: false, error: validated.error });
      }

      try {
        const { conversationKey } = validated.data;
        assertAuthorizedConversation(conversationKey, userId);
        socket.join(getConversationRoom(conversationKey));

        const response = { conversationKey };
        socket.emit('conversation:joined', response);
        return safeAck(ack, { ok: true, data: response });
      } catch (err) {
        const error = formatSocketError(err, 'Unable to join conversation.');
        socket.emit('conversation:rejected', {
          conversationKey: validated.data.conversationKey,
          ...error,
        });
        return safeAck(ack, { ok: false, error });
      }
    });

    socket.on('conversation:leave', (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketConversationSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      const { conversationKey } = validated.data;
      const room = getConversationRoom(conversationKey);
      socket.leave(room);

      if (stopTyping(conversationKey, userId)) {
        socket.to(room).emit('typing:stop', { conversationKey, userId });
      }
      return safeAck(ack, { ok: true, data: { conversationKey } });
    });

    socket.on('message:send', async (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketSendMessageSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      try {
        const { conversationKey, content, clientMessageId } = validated.data;
        const { message, duplicate } = await sendMessage({
          conversationKey,
          senderId: userId,
          content,
          clientMessageId,
        });

        // Clear sender typing state upon message send
        if (stopTyping(conversationKey, userId)) {
          socket.to(getConversationRoom(conversationKey)).emit('typing:stop', {
            conversationKey,
            userId,
          });
        }

        // Only broadcast new non-duplicate persisted messages
        if (!duplicate) {
          io.to(getConversationRoom(conversationKey))
            .to(getUserRoom(message.recipientId))
            .emit('message:new', message);
        }

        socket.emit('message:ack', {
          messageId: message.id,
          clientMessageId: message.clientMessageId,
          conversationKey: message.conversationKey,
          status: message.status,
          duplicate,
        });

        return safeAck(ack, { ok: true, data: { message, duplicate } });
      } catch (err) {
        return emitError(formatSocketError(err, 'Unable to send message.'), ack);
      }
    });

    socket.on('typing:start', (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketConversationSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      try {
        const { conversationKey } = validated.data;
        assertAuthorizedConversation(conversationKey, userId);

        if (shouldEmitTypingStart(conversationKey, userId)) {
          socket.to(getConversationRoom(conversationKey)).emit('typing:start', {
            conversationKey,
            userId,
          });
        }
        return safeAck(ack, { ok: true });
      } catch (err) {
        return emitError(formatSocketError(err, 'Unable to update typing state.'), ack);
      }
    });

    socket.on('typing:stop', (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketConversationSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      try {
        const { conversationKey } = validated.data;
        assertAuthorizedConversation(conversationKey, userId);

        if (stopTyping(conversationKey, userId)) {
          socket.to(getConversationRoom(conversationKey)).emit('typing:stop', {
            conversationKey,
            userId,
          });
        }
        return safeAck(ack, { ok: true });
      } catch (err) {
        return emitError(formatSocketError(err, 'Unable to update typing state.'), ack);
      }
    });

    socket.on('message:delivered', async (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketDeliveredSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      try {
        const receipt = await markMessageDelivered({
          conversationKey: validated.data.conversationKey,
          messageId: validated.data.messageId,
          recipientId: userId,
        });

        if (receipt) {
          io.to(getConversationRoom(receipt.conversationKey))
            .to(getUserRoom(receipt.senderId))
            .emit('message:receipt', receipt);
        }

        return safeAck(ack, { ok: true, data: receipt });
      } catch (err) {
        return emitError(formatSocketError(err, 'Unable to acknowledge delivery.'), ack);
      }
    });

    socket.on('message:read', async (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketMarkReadSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      try {
        const receipt = await markMessagesRead({
          conversationKey: validated.data.conversationKey,
          recipientId: userId,
          messageIds: validated.data.messageIds,
        });

        if (receipt.modifiedCount > 0) {
          io.to(getConversationRoom(receipt.conversationKey))
            .to(getUserRoom(receipt.peerId))
            .emit('message:read_receipt', receipt);
        }

        return safeAck(ack, { ok: true, data: receipt });
      } catch (err) {
        return emitError(formatSocketError(err, 'Unable to mark messages as read.'), ack);
      }
    });

    socket.on('message:edit', async (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketEditMessageSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      try {
        const message = await editMessage({
          conversationKey: validated.data.conversationKey,
          messageId: validated.data.messageId,
          senderId: userId,
          content: validated.data.content,
        });

        io.to(getConversationRoom(message.conversationKey))
          .to(getUserRoom(message.recipientId))
          .emit('message:updated', message);

        return safeAck(ack, { ok: true, data: { message } });
      } catch (err) {
        return emitError(formatSocketError(err, 'Unable to edit message.'), ack);
      }
    });

    socket.on('message:delete', async (payload, ack) => {
      if (!guardRateLimit(ack)) return;
      const validated = validateSocketPayload(socketDeleteMessageSchema, payload);
      if (!validated.ok) {
        return emitError(validated.error, ack);
      }

      try {
        const message = await deleteMessage({
          conversationKey: validated.data.conversationKey,
          messageId: validated.data.messageId,
          senderId: userId,
        });

        io.to(getConversationRoom(message.conversationKey))
          .to(getUserRoom(message.recipientId))
          .emit('message:deleted', message);

        return safeAck(ack, { ok: true, data: { message } });
      } catch (err) {
        return emitError(formatSocketError(err, 'Unable to delete message.'), ack);
      }
    });

    socket.on('disconnect', () => {
      const clearedConversations = clearUserTyping(userId);
      for (const conversationKey of clearedConversations) {
        socket.to(getConversationRoom(conversationKey)).emit('typing:stop', {
          conversationKey,
          userId,
        });
      }

      const { isLastConnection } = removeUserConnection(userId, socket.id);
      if (isLastConnection) {
        socket.broadcast.emit('presence:update', {
          userId,
          isOnline: false,
          lastSeenAt: new Date().toISOString(),
        });
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getSocketServer() {
  return ioInstance;
}

export function closeSocketServer() {
  return new Promise((resolve) => {
    if (!ioInstance) {
      resolve();
      return;
    }
    const closing = ioInstance;
    ioInstance = null;
    closing.close(() => resolve());
  });
}
