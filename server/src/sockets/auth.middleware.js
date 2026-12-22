import { env } from '../config/env.js';
import { Session, User } from '../models/index.js';
import { sanitizeUser, verifyAccessToken } from '../utils/tokens.js';

export function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) {
    return cookies;
  }
  for (const pair of cookieHeader.split(';')) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    const rawValue = pair.slice(eqIndex + 1).trim();
    try {
      cookies[decodeURIComponent(key)] = decodeURIComponent(rawValue);
    } catch {
      // Skip malformed cookie segments
    }
  }
  return cookies;
}

function createSocketAuthError(message, code) {
  const err = new Error(message);
  err.data = { code, message };
  return err;
}

export async function authenticateSocket(socket, next) {
  try {
    // Reject query-string tokens by design; authenticate strictly via HttpOnly cookie
    const cookies = parseCookies(socket?.handshake?.headers?.cookie || '');
    const token = cookies[env.auth.accessCookieName];

    if (!token) {
      return next(createSocketAuthError('Authentication required.', 'AUTHENTICATION_REQUIRED'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      const isExpired = err?.name === 'TokenExpiredError';
      return next(
        createSocketAuthError(
          isExpired ? 'Access token has expired.' : 'Invalid access token.',
          isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'
        )
      );
    }

    const session = await Session.findOne({
      _id: payload.sid,
      user: payload.sub,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    }).lean();

    if (!session) {
      return next(createSocketAuthError('Session is invalid or has expired.', 'SESSION_INVALID'));
    }

    const user = await User.findById(payload.sub);
    if (!user || user.isDeleted) {
      return next(createSocketAuthError('Account not found.', 'ACCOUNT_NOT_FOUND'));
    }
    if (user.isActive === false) {
      return next(createSocketAuthError('This account has been deactivated.', 'ACCOUNT_INACTIVE'));
    }

    socket.data = socket.data || {};
    socket.data.user = sanitizeUser(user);
    socket.data.sessionId = String(session._id);
    return next();
  } catch {
    return next(
      createSocketAuthError('Unable to authenticate socket connection.', 'AUTH_ERROR')
    );
  }
}
