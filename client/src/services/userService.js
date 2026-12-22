import api from './api.js';

export async function listUsersRequest({ q = '', page = 1, limit = 15 } = {}, config = {}) {
  const params = { page, limit };
  const trimmed = String(q || '').trim();
  if (trimmed) {
    params.q = trimmed;
  }

  const { data } = await api.get('/users', {
    ...config,
    params,
  });

  return {
    users: data?.data?.users || [],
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
