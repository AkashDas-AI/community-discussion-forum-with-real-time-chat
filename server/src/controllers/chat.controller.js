import {
  deleteMessage,
  editMessage,
  getConversationMetadata,
  getConversationRoom,
  getUserRoom,
  initiateConversation,
  listConversations,
  listMessages,
} from '../services/chat.service.js';
import { getSocketServer } from '../sockets/index.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function editMessageHandler(req, res, next) {
  try {
    const { conversationKey, messageId } = req.validated?.params || req.params;
    const { content } = req.validated?.body || req.body;
    const message = await editMessage({
      conversationKey,
      messageId,
      senderId: req.user.id,
      content,
    });

    const io = getSocketServer();
    if (io) {
      io.to(getConversationRoom(conversationKey))
        .to(getUserRoom(message.recipientId))
        .emit('message:updated', message);
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Message updated successfully.',
      data: { message },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMessageHandler(req, res, next) {
  try {
    const { conversationKey, messageId } = req.validated?.params || req.params;
    const message = await deleteMessage({
      conversationKey,
      messageId,
      senderId: req.user.id,
    });

    const io = getSocketServer();
    if (io) {
      io.to(getConversationRoom(conversationKey))
        .to(getUserRoom(message.recipientId))
        .emit('message:deleted', message);
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Message deleted successfully.',
      data: { message },
    });
  } catch (err) {
    return next(err);
  }
}

export async function startConversation(req, res, next) {
  try {
    const { recipientId } = req.validated?.body || req.body;
    const conversation = await initiateConversation({
      currentUserId: req.user.id,
      recipientId,
    });
    return sendSuccess(res, {
      statusCode: 200,
      data: { conversation },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getConversations(req, res, next) {
  try {
    const conversations = await listConversations({ userId: req.user.id });
    return sendSuccess(res, {
      statusCode: 200,
      data: { conversations },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getConversation(req, res, next) {
  try {
    const { conversationKey } = req.validated?.params || req.params;
    const conversation = await getConversationMetadata({
      conversationKey,
      userId: req.user.id,
    });
    return sendSuccess(res, {
      statusCode: 200,
      data: { conversation },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMessages(req, res, next) {
  try {
    const { conversationKey } = req.validated?.params || req.params;
    const { page, limit } = req.validated?.query || req.query;
    const result = await listMessages({
      conversationKey,
      userId: req.user.id,
      page,
      limit,
    });
    return sendSuccess(res, {
      statusCode: 200,
      data: { messages: result.items },
      meta: { pagination: result.pagination },
    });
  } catch (err) {
    return next(err);
  }
}
