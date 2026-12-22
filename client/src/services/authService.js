import api from './api.js';

export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  const errPayload = error?.response?.data?.error;
  return {
    message: errPayload?.message || error?.message || fallback,
    code: errPayload?.code || 'REQUEST_FAILED',
    details: Array.isArray(errPayload?.details) ? errPayload.details : null,
  };
}

export async function registerRequest(payload) {
  const { data } = await api.post('/auth/register', payload);
  return data;
}

export async function loginRequest(payload) {
  const { data } = await api.post('/auth/login', payload);
  return data;
}

export async function refreshRequest() {
  const { data } = await api.post('/auth/refresh');
  return data;
}

export async function logoutRequest() {
  const { data } = await api.post('/auth/logout');
  return data;
}

export async function logoutAllRequest() {
  const { data } = await api.post('/auth/logout-all');
  return data;
}

export async function getMeRequest() {
  const { data } = await api.get('/auth/me');
  return data;
}
