import { env } from '../config/env.js';
import {
  getCurrentUser,
  loginUser,
  logoutAllUserSessions,
  logoutUser,
  refreshUserSession,
  registerUser,
} from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { clearAuthCookies, setAuthCookies } from '../utils/tokens.js';

export async function register(req, res, next) {
  try {
    const user = await registerUser(req.validated?.body || req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account registered successfully.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { user, accessToken, refreshToken, csrfToken } = await loginUser(
      req.validated?.body || req.body
    );
    setAuthCookies(res, { accessToken, refreshToken, csrfToken });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed in successfully.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[env.auth.refreshCookieName];
    const { user, accessToken, refreshToken, csrfToken } =
      await refreshUserSession(rawRefreshToken);

    setAuthCookies(res, { accessToken, refreshToken, csrfToken });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Session refreshed successfully.',
      data: { user },
    });
  } catch (err) {
    clearAuthCookies(res);
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[env.auth.refreshCookieName];
    const rawAccessToken = req.cookies?.[env.auth.accessCookieName];
    await logoutUser(rawRefreshToken, rawAccessToken);
    clearAuthCookies(res);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed out successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function logoutAll(req, res, next) {
  try {
    await logoutAllUserSessions(req.user.id);
    clearAuthCookies(res);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'All sessions signed out successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await getCurrentUser(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}
