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

export async function verifyEmailRequest(token) {
  const { data } = await api.post('/auth/verify-email', { token });
  return data;
}

export async function resendVerificationRequest(email) {
  const { data } = await api.post('/auth/resend-verification', { email });
  return data;
}

export async function forgotPasswordRequest(email) {
  const { data } = await api.post('/auth/forgot-password', { email });
  return data;
}

export async function resetPasswordRequest({ token, password }) {
  const { data } = await api.post('/auth/reset-password', { token, password });
  return data;
}

export async function changePasswordRequest({ currentPassword, newPassword }) {
  const { data } = await api.post('/auth/change-password', {
    currentPassword,
    newPassword,
  });
  return data;
}

export async function changeEmailRequest({ currentPassword, newEmail }) {
  const { data } = await api.post('/auth/change-email', {
    currentPassword,
    newEmail,
  });
  return data;
}

export async function verifyEmailChangeRequest(token) {
  const { data } = await api.post('/auth/verify-email-change', { token });
  return data;
}

export async function deactivateAccountRequest(currentPassword) {
  const { data } = await api.post('/auth/deactivate', { currentPassword });
  return data;
}

export async function deleteAccountRequest({ currentPassword, confirmation }) {
  const { data } = await api.delete('/auth/account', {
    data: { currentPassword, confirmation },
  });
  return data;
}
