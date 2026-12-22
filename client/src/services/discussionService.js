import api from './api.js';
import { extractApiError } from './authService.js';
import { buildListDiscussionsParams } from '../utils/discussionUtils.js';

export function formatDiscussionError(error, fallback = 'Unable to load discussions right now.') {
  const parsed = extractApiError(error, fallback);
  const status = error?.response?.status || null;
  const fieldErrors = {};

  if (Array.isArray(parsed.details)) {
    for (const item of parsed.details) {
      if (item?.field && item?.message && !fieldErrors[item.field]) {
        fieldErrors[item.field] = item.message;
      }
    }
  }

  return {
    ...parsed,
    status,
    fieldErrors,
    isCanceled: error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError',
  };
}

export async function listDiscussionsRequest(filters = {}, config = {}) {
  const params = buildListDiscussionsParams(filters);
  const { data } = await api.get('/discussions', {
    ...config,
    params,
  });
  return {
    discussions: data?.data?.discussions || [],
    pagination: data?.meta?.pagination || {
      page: filters.page || 1,
      limit: filters.limit || 10,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export async function getDiscussionRequest(id, config = {}) {
  const { data } = await api.get(`/discussions/${encodeURIComponent(id)}`, config);
  return data?.data?.discussion || null;
}

export async function createDiscussionRequest(payload) {
  const { data } = await api.post('/discussions', payload);
  return data?.data?.discussion || null;
}

export async function updateDiscussionRequest(id, payload) {
  const { data } = await api.patch(`/discussions/${encodeURIComponent(id)}`, payload);
  return data?.data?.discussion || null;
}

export async function deleteDiscussionRequest(id) {
  const { data } = await api.delete(`/discussions/${encodeURIComponent(id)}`);
  return data?.data || { id, deleted: true };
}
