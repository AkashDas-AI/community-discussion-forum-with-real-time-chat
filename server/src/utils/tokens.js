import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const UNIT_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function parseDurationToMs(duration, fallbackMs) {
  if (typeof duration !== 'string') return fallbackMs;
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) return fallbackMs;
  return Number.parseInt(match[1], 10) * UNIT_MS[match[2]];
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateRandomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function getJwtSecret() {
  if (!env.auth.jwtSecret) {
    throw new Error('JWT_SECRET is not configured. Set JWT_SECRET in server/.env.');
  }
  return env.auth.jwtSecret;
}

export function signAccessToken({ userId, sessionId }) {
  return jwt.sign(
    {
      sub: String(userId),
      sid: String(sessionId),
      type: 'access',
    },
    getJwtSecret(),
    { expiresIn: env.auth.accessExpiresIn }
  );
}

export function signRefreshToken({ userId, sessionId, familyId, jti }) {
  return jwt.sign(
    {
      sub: String(userId),
      sid: String(sessionId),
      fam: String(familyId),
      jti: String(jti),
      type: 'refresh',
    },
    getJwtSecret(),
    { expiresIn: env.auth.refreshExpiresIn }
  );
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(token, getJwtSecret());
  if (payload?.type !== 'access' || !payload?.sub || !payload?.sid) {
    throw new Error('Invalid access token claims');
  }
  return payload;
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, getJwtSecret());
  if (payload?.type !== 'refresh' || !payload?.sub || !payload?.sid || !payload?.fam || !payload?.jti) {
    throw new Error('Invalid refresh token claims');
  }
  return payload;
}

function baseCookieOptions(httpOnly) {
  const opts = {
    httpOnly,
    secure: env.auth.cookieSecure,
    sameSite: env.auth.cookieSameSite,
    path: '/',
  };
  if (env.auth.cookieDomain) {
    opts.domain = env.auth.cookieDomain;
  }
  return opts;
}

export function setAuthCookies(res, { accessToken, refreshToken, csrfToken }) {
  const accessMaxAge = parseDurationToMs(env.auth.accessExpiresIn, 15 * 60 * 1000);
  const refreshMaxAge = parseDurationToMs(env.auth.refreshExpiresIn, 7 * 24 * 60 * 60 * 1000);

  res.cookie(env.auth.accessCookieName, accessToken, {
    ...baseCookieOptions(true),
    maxAge: accessMaxAge,
  });

  res.cookie(env.auth.refreshCookieName, refreshToken, {
    ...baseCookieOptions(true),
    maxAge: refreshMaxAge,
  });

  if (csrfToken) {
    res.cookie(env.auth.csrfCookieName, csrfToken, {
      ...baseCookieOptions(false), // Readable by frontend Axios to send X-CSRF-Token header
      maxAge: refreshMaxAge,
    });
  }
}

export function clearAuthCookies(res) {
  const httpOnlyOpts = baseCookieOptions(true);
  const csrfOpts = baseCookieOptions(false);

  res.clearCookie(env.auth.accessCookieName, httpOnlyOpts);
  res.clearCookie(env.auth.refreshCookieName, httpOnlyOpts);
  res.clearCookie(env.auth.csrfCookieName, csrfOpts);
}

export function sanitizePublicUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;
  return {
    id: String(obj._id || obj.id),
    fullName: obj.fullName,
    username: obj.username,
    role: obj.role,
    headline: obj.headline,
    bio: obj.bio,
    avatarUrl: obj.avatarUrl,
    isOnline: Boolean(obj.isOnline),
    lastSeenAt: obj.lastSeenAt || null,
    createdAt: obj.createdAt || null,
  };
}

export function sanitizePrivateUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;
  return {
    ...sanitizePublicUser(obj),
    email: obj.email,
    emailVerified: Boolean(obj.emailVerified),
    emailVerifiedAt: obj.emailVerifiedAt || null,
    pendingEmail: obj.pendingEmail || null,
    isActive: obj.isActive !== false,
    updatedAt: obj.updatedAt || null,
  };
}

export const sanitizeUser = sanitizePrivateUser;
