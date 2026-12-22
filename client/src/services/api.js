import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const CSRF_COOKIE_NAME =
  import.meta.env.VITE_CSRF_COOKIE_NAME || 'csrf_token';

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);
const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

export function getCookie(name = CSRF_COOKIE_NAME) {
  if (typeof document === 'undefined') return '';
  const encodedName = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(encodedName)) {
      return decodeURIComponent(trimmed.slice(encodedName.length));
    }
  }
  return '';
}

export function hasCsrfSessionCookie() {
  return Boolean(getCookie(CSRF_COOKIE_NAME));
}

export function shouldAttemptRefresh(error, hasCsrfCookie = hasCsrfSessionCookie()) {
  const originalRequest = error?.config;
  const status = error?.response?.status;
  const requestUrl = originalRequest?.url || '';

  if (!originalRequest || originalRequest._retry || originalRequest.skipAuthRefresh) {
    return false;
  }
  if (status !== 401) {
    return false;
  }
  if (SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path))) {
    return false;
  }
  // Without a CSRF cookie, POST /auth/refresh cannot pass server requireCsrf protection
  if (!hasCsrfCookie) {
    return false;
  }
  return true;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (MUTATING_METHODS.has(method)) {
    const csrfToken = getCookie(CSRF_COOKIE_NAME);
    if (csrfToken) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }
  return config;
});

let isRefreshing = false;
let pendingQueue = [];

function flushQueue(error) {
  for (const { resolve, reject } of pendingQueue) {
    if (error) {
      reject(error);
    } else {
      resolve();
    }
  }
  pendingQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;

    if (!shouldAttemptRefresh(error)) {
      if (
        error?.response?.status === 401 &&
        !SKIP_REFRESH_PATHS.some((path) => (originalRequest?.url || '').includes(path)) &&
        !hasCsrfSessionCookie()
      ) {
        unauthorizedHandler?.();
      }
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        pendingQueue.push({
          resolve: () => resolve(api(originalRequest)),
          reject,
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      await api.post('/auth/refresh');
      flushQueue(null);
      return api(originalRequest);
    } catch (refreshError) {
      flushQueue(refreshError);
      unauthorizedHandler?.();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default api;
