import api from './api.js';
import { extractApiError } from './authService.js';
import { normalizeDashboardPayload } from '../utils/dashboardUtils.js';

export function formatDashboardError(
  error,
  fallback = 'Unable to load dashboard data.'
) {
  const parsed = extractApiError(error, fallback);
  return {
    ...parsed,
    status: error?.response?.status || null,
    isCanceled: error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError',
  };
}

export async function getDashboardRequest(config = {}) {
  const { data } = await api.get('/dashboard', config);
  return normalizeDashboardPayload(data?.data);
}
