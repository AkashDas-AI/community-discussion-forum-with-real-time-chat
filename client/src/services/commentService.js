import api from './api.js';
import { extractApiError } from './authService.js';
import { buildListCommentsParams } from '../utils/commentUtils.js';

export function formatCommentError(error, fallback = 'Unable to process comment request.') {
  const parsed = extractApiError(error, fallback);
  const status = error?.response?.status || null;
  return {
    ...parsed,
    status,
    isCanceled: error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError',
  };
}

export async function listCommentsRequest(discussionId, filters = {}, config = {}) {
  const params = buildListCommentsParams(filters);
  const { data } = await api.get(
    `/discussions/${encodeURIComponent(discussionId)}/comments`,
    {
      ...config,
      params,
    }
  );
  return {
    comments: data?.data?.comments || [],
    pagination: data?.meta?.pagination || {
      page: params.page,
      limit: params.limit,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export async function createCommentRequest(discussionId, content) {
  const { data } = await api.post(
    `/discussions/${encodeURIComponent(discussionId)}/comments`,
    { content }
  );
  return data?.data?.comment || null;
}

export async function createReplyRequest(discussionId, commentId, content) {
  const { data } = await api.post(
    `/discussions/${encodeURIComponent(discussionId)}/comments/${encodeURIComponent(commentId)}/replies`,
    { content }
  );
  return data?.data?.reply || null;
}

export async function updateCommentRequest(discussionId, commentId, content) {
  const { data } = await api.patch(
    `/discussions/${encodeURIComponent(discussionId)}/comments/${encodeURIComponent(commentId)}`,
    { content }
  );
  return data?.data?.comment || null;
}

export async function deleteCommentRequest(discussionId, commentId) {
  const { data } = await api.delete(
    `/discussions/${encodeURIComponent(discussionId)}/comments/${encodeURIComponent(commentId)}`
  );
  return data?.data || null;
}
