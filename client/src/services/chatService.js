import api from './api.js';
import { extractApiError } from './authService.js';
import { MESSAGES_PAGE_LIMIT } from '../utils/chatUtils.js';

export function formatChatError(error, fallback = 'Unable to load chat data.') {
  const parsed = extractApiError(error, fallback);
  return {
    ...parsed,
    status: error?.response?.status || null,
    isCanceled: error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError',
  };
}

export async function listConversationsRequest(config = {}) {
  const { data } = await api.get('/conversations', config);
  return data?.data?.conversations || [];
}

export async function getConversationRequest(conversationKey, config = {}) {
  const { data } = await api.get(
    `/conversations/${encodeURIComponent(conversationKey)}`,
    config
  );
  return data?.data?.conversation || null;
}

export async function initiateConversationRequest(recipientId) {
  const { data } = await api.post('/conversations', { recipientId });
  return data?.data?.conversation || null;
}

export async function listMessagesRequest(
  conversationKey,
  { page = 1, limit = MESSAGES_PAGE_LIMIT } = {},
  config = {}
) {
  const { data } = await api.get(
    `/conversations/${encodeURIComponent(conversationKey)}/messages`,
    {
      ...config,
      params: { page, limit },
    }
  );
  return {
    messages: data?.data?.messages || [],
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

export async function editMessageRequest(conversationKey, messageId, content) {
  const { data } = await api.patch(
    `/conversations/${encodeURIComponent(conversationKey)}/messages/${encodeURIComponent(messageId)}`,
    { content }
  );
  return data?.data?.message || null;
}

export async function deleteMessageRequest(conversationKey, messageId) {
  const { data } = await api.delete(
    `/conversations/${encodeURIComponent(conversationKey)}/messages/${encodeURIComponent(messageId)}`
  );
  return data?.data?.message || null;
}
