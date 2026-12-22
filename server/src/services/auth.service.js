import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Session, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import {
  generateRandomToken,
  hashToken,
  parseDurationToMs,
  sanitizeUser,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

function getRefreshExpiresAt() {
  const ms = parseDurationToMs(env.auth.refreshExpiresIn, 7 * 24 * 60 * 60 * 1000);
  return new Date(Date.now() + ms);
}

export async function registerUser({ fullName, username, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim().toLowerCase();

  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  })
    .select('email username')
    .lean();

  if (existing) {
    if (existing.email === normalizedEmail) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_TAKEN');
    }
    throw new AppError('This username is already taken.', 409, 'USERNAME_TAKEN');
  }

  const passwordHash = await hashPassword(password);

  try {
    const user = await User.create({
      fullName: fullName.trim(),
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
    });
    return sanitizeUser(user);
  } catch (err) {
    if (err?.code === 11000) {
      const key = Object.keys(err.keyPattern || {})[0];
      if (key === 'email') {
        throw new AppError('An account with this email already exists.', 409, 'EMAIL_TAKEN');
      }
      if (key === 'username') {
        throw new AppError('This username is already taken.', 409, 'USERNAME_TAKEN');
      }
      throw new AppError('Account details are already in use.', 409, 'DUPLICATE_ACCOUNT');
    }
    throw err;
  }
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await comparePassword(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const sessionId = new mongoose.Types.ObjectId();
  const familyId = generateRandomToken(16);
  const jti = generateRandomToken(16);

  const accessToken = signAccessToken({ userId: user._id, sessionId });
  const refreshToken = signRefreshToken({ userId: user._id, sessionId, familyId, jti });
  const refreshTokenHash = hashToken(refreshToken);
  const csrfToken = generateRandomToken(24);

  await Session.create({
    _id: sessionId,
    user: user._id,
    familyId,
    refreshTokenHash,
    expiresAt: getRefreshExpiresAt(),
    lastUsedAt: new Date(),
  });

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
    csrfToken,
  };
}

export async function refreshUserSession(rawRefreshToken) {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is required.', 401, 'REFRESH_TOKEN_MISSING');
  }

  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch (err) {
    const isExpired = err?.name === 'TokenExpiredError';
    throw new AppError(
      isExpired ? 'Refresh token has expired.' : 'Invalid refresh token.',
      401,
      isExpired ? 'REFRESH_TOKEN_EXPIRED' : 'INVALID_REFRESH_TOKEN'
    );
  }

  const incomingHash = hashToken(rawRefreshToken);
  const session = await Session.findById(payload.sid).select('+refreshTokenHash');

  if (!session) {
    // Unknown session for valid signed token -> revoke entire token family defensively
    await Session.updateMany(
      { familyId: payload.fam, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date() } }
    );
    throw new AppError('Session not found. Please sign in again.', 401, 'SESSION_INVALID');
  }

  // Reuse detection: revoked session or mismatched hash means potential token replay
  if (session.isRevoked || session.refreshTokenHash !== incomingHash) {
    await Session.updateMany(
      { familyId: session.familyId, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date() } }
    );
    throw new AppError(
      'Refresh token reuse detected. Session has been revoked.',
      401,
      'TOKEN_REUSE_DETECTED'
    );
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.isRevoked = true;
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Session has expired. Please sign in again.', 401, 'SESSION_EXPIRED');
  }

  const user = await User.findById(session.user);
  if (!user) {
    session.isRevoked = true;
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Account not found.', 401, 'ACCOUNT_NOT_FOUND');
  }

  const newJti = generateRandomToken(16);
  const newAccessToken = signAccessToken({ userId: user._id, sessionId: session._id });
  const newRefreshToken = signRefreshToken({
    userId: user._id,
    sessionId: session._id,
    familyId: session.familyId,
    jti: newJti,
  });
  const newRefreshHash = hashToken(newRefreshToken);
  const newCsrfToken = generateRandomToken(24);

  // Atomic rotation to prevent concurrent refresh race conditions
  const updated = await Session.findOneAndUpdate(
    {
      _id: session._id,
      isRevoked: false,
      refreshTokenHash: incomingHash,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        refreshTokenHash: newRefreshHash,
        expiresAt: getRefreshExpiresAt(),
        lastUsedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    await Session.updateMany(
      { familyId: session.familyId, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date() } }
    );
    throw new AppError(
      'Concurrent refresh conflict detected. Please sign in again.',
      401,
      'TOKEN_REUSE_DETECTED'
    );
  }

  return {
    user: sanitizeUser(user),
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    csrfToken: newCsrfToken,
  };
}

export async function logoutUser(rawRefreshToken, rawAccessToken = null) {
  if (rawRefreshToken) {
    const incomingHash = hashToken(rawRefreshToken);
    const result = await Session.updateOne(
      { refreshTokenHash: incomingHash, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date() } }
    );
    if (result?.modifiedCount > 0) return;
  }

  // Fallback: revoke session from valid access token if refresh cookie is missing/stale
  if (rawAccessToken) {
    try {
      const { verifyAccessToken } = await import('../utils/tokens.js');
      const payload = verifyAccessToken(rawAccessToken);
      await Session.updateOne(
        { _id: payload.sid, user: payload.sub, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: new Date() } }
      );
    } catch {
      // Ignore expired/invalid access token during logout
    }
  }
}

export async function logoutAllUserSessions(userId) {
  await Session.updateMany(
    { user: userId, isRevoked: false },
    { $set: { isRevoked: true, revokedAt: new Date() } }
  );
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('Account not found.', 404, 'ACCOUNT_NOT_FOUND');
  }
  return sanitizeUser(user);
}
