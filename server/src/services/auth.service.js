import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AuthToken, Notification, Session, User } from '../models/index.js';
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
import {
  isEmailConfigured,
  sendEmailChangedNotificationEmail,
  sendEmailChangeVerificationEmail,
  sendPasswordChangedEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './email.service.js';

const GENERIC_RESEND_MESSAGE =
  'If an unverified account exists for that email, a verification request has been processed.';
const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email, a password reset request has been processed.';

async function issueAuthToken({ userId, type, expiresIn, fallbackMs, metadata = {} }) {
  const now = new Date();
  // Invalidate older unused tokens of the same type for this user
  await AuthToken.updateMany(
    { user: userId, type, consumedAt: null },
    { $set: { consumedAt: now } }
  );

  const rawToken = generateRandomToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + parseDurationToMs(expiresIn, fallbackMs));

  await AuthToken.create({
    user: userId,
    type,
    tokenHash,
    expiresAt,
    metadata,
  });

  return rawToken;
}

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
      emailVerified: false,
      emailVerifiedAt: null,
    });

    let verificationEmailSent = false;
    if (isEmailConfigured()) {
      try {
        const rawToken = await issueAuthToken({
          userId: user._id,
          type: 'email_verification',
          expiresIn: env.auth.emailVerificationExpiresIn,
          fallbackMs: 24 * 60 * 60 * 1000,
        });
        await sendVerificationEmail({
          to: user.email,
          fullName: user.fullName,
          token: rawToken,
        });
        verificationEmailSent = true;
      } catch {
        verificationEmailSent = false;
      }
    }

    return {
      user: sanitizeUser(user),
      verificationEmailSent,
    };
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

  if (!user || user.isDeleted || user.isActive === false) {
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
  if (!user || user.isDeleted || user.isActive === false) {
    session.isRevoked = true;
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Account is inactive or not found.', 401, 'ACCOUNT_INACTIVE');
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

export async function verifyEmailToken(rawToken) {
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const tokenDoc = await AuthToken.findOneAndUpdate(
    {
      tokenHash,
      type: 'email_verification',
      consumedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { consumedAt: now } },
    { returnDocument: 'after' }
  );

  if (!tokenDoc) {
    throw new AppError(
      'Verification link is invalid or has expired.',
      400,
      'INVALID_VERIFICATION_TOKEN'
    );
  }

  const user = await User.findByIdAndUpdate(
    tokenDoc.user,
    {
      $set: {
        emailVerified: true,
        emailVerifiedAt: now,
      },
    },
    { returnDocument: 'after' }
  );

  if (!user) {
    throw new AppError('Account not found.', 404, 'ACCOUNT_NOT_FOUND');
  }

  await AuthToken.updateMany(
    { user: user._id, type: 'email_verification', consumedAt: null },
    { $set: { consumedAt: now } }
  );

  return sanitizeUser(user);
}

export async function resendVerificationEmail(email) {
  if (!isEmailConfigured()) {
    throw new AppError(
      'Email delivery service is not configured.',
      503,
      'EMAIL_SERVICE_UNAVAILABLE'
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user || user.emailVerified) {
    return { message: GENERIC_RESEND_MESSAGE };
  }

  const rawToken = await issueAuthToken({
    userId: user._id,
    type: 'email_verification',
    expiresIn: env.auth.emailVerificationExpiresIn,
    fallbackMs: 24 * 60 * 60 * 1000,
  });

  try {
    await sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      token: rawToken,
    });
  } catch (err) {
    console.error(
      '[AuthService] Verification email delivery failed:',
      err?.code || 'EMAIL_DELIVERY_FAILED'
    );
  }

  return { message: GENERIC_RESEND_MESSAGE };
}

export async function requestPasswordReset(email) {
  if (!isEmailConfigured()) {
    throw new AppError(
      'Email delivery service is not configured.',
      503,
      'EMAIL_SERVICE_UNAVAILABLE'
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
  }

  const rawToken = await issueAuthToken({
    userId: user._id,
    type: 'password_reset',
    expiresIn: env.auth.passwordResetExpiresIn,
    fallbackMs: 30 * 60 * 1000,
  });

  try {
    await sendPasswordResetEmail({
      to: user.email,
      fullName: user.fullName,
      token: rawToken,
    });
  } catch (err) {
    console.error(
      '[AuthService] Password reset email delivery failed:',
      err?.code || 'EMAIL_DELIVERY_FAILED'
    );
  }

  return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
}

export async function resetPasswordWithToken({ token, password }) {
  const tokenHash = hashToken(token);
  const now = new Date();
  const passwordHash = await hashPassword(password);

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const tokenDoc = await AuthToken.findOneAndUpdate(
        {
          tokenHash,
          type: 'password_reset',
          consumedAt: null,
          expiresAt: { $gt: now },
        },
        { $set: { consumedAt: now } },
        { returnDocument: 'after', session: dbSession }
      );

      if (!tokenDoc) {
        throw new AppError(
          'Password reset link is invalid or has expired.',
          400,
          'INVALID_RESET_TOKEN'
        );
      }

      const user = await User.findByIdAndUpdate(
        tokenDoc.user,
        { $set: { passwordHash } },
        { returnDocument: 'after', session: dbSession }
      );

      if (!user) {
        throw new AppError('Account not found.', 404, 'ACCOUNT_NOT_FOUND');
      }

      // Invalidate remaining reset tokens and revoke ALL active sessions atomically
      await AuthToken.updateMany(
        { user: user._id, type: 'password_reset', consumedAt: null },
        { $set: { consumedAt: now } },
        { session: dbSession }
      );

      await Session.updateMany(
        { user: user._id, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: now } },
        { session: dbSession }
      );
    });
  } finally {
    await dbSession.endSession();
  }

  return { message: 'Password has been reset successfully. Please sign in again.' };
}

export async function changeUserPassword({ userId, sessionId, currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.isDeleted || user.isActive === false) {
    throw new AppError('Account not found or inactive.', 401, 'ACCOUNT_INACTIVE');
  }

  const isCurrentValid = await comparePassword(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const isReused = await comparePassword(newPassword, user.passwordHash);
  if (isReused) {
    throw new AppError(
      'New password must be different from your current password.',
      400,
      'PASSWORD_REUSE'
    );
  }

  const newHash = await hashPassword(newPassword);
  const now = new Date();

  user.passwordHash = newHash;
  await user.save();

  // Revoke all other active sessions so old credentials cannot persist elsewhere
  await Session.updateMany(
    {
      user: user._id,
      _id: { $ne: sessionId },
      isRevoked: false,
    },
    { $set: { isRevoked: true, revokedAt: now } }
  );

  if (isEmailConfigured()) {
    try {
      await sendPasswordChangedEmail({ to: user.email, fullName: user.fullName });
    } catch (err) {
      console.error(
        '[AuthService] Password-changed notification failed:',
        err?.code || 'EMAIL_DELIVERY_FAILED'
      );
    }
  }

  return { message: 'Password changed successfully. Other active sessions have been signed out.' };
}

export async function requestEmailChange({ userId, currentPassword, newEmail }) {
  if (!isEmailConfigured()) {
    throw new AppError(
      'Email delivery service is not configured.',
      503,
      'EMAIL_SERVICE_UNAVAILABLE'
    );
  }

  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.isDeleted || user.isActive === false) {
    throw new AppError('Account not found or inactive.', 401, 'ACCOUNT_INACTIVE');
  }

  const isCurrentValid = await comparePassword(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const normalizedNewEmail = newEmail.trim().toLowerCase();
  if (normalizedNewEmail === user.email) {
    throw new AppError(
      'New email must be different from your current email address.',
      400,
      'EMAIL_UNCHANGED'
    );
  }

  const existing = await User.findOne({ email: normalizedNewEmail }).select('_id').lean();
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_TAKEN');
  }

  const rawToken = await issueAuthToken({
    userId: user._id,
    type: 'email_change',
    expiresIn: env.auth.emailVerificationExpiresIn,
    fallbackMs: 24 * 60 * 60 * 1000,
    metadata: { newEmail: normalizedNewEmail },
  });

  user.pendingEmail = normalizedNewEmail;
  await user.save();

  try {
    await sendEmailChangeVerificationEmail({
      to: normalizedNewEmail,
      fullName: user.fullName,
      token: rawToken,
    });
  } catch (err) {
    console.error(
      '[AuthService] Email-change verification delivery failed:',
      err?.code || 'EMAIL_DELIVERY_FAILED'
    );
  }

  return {
    message: 'A verification link has been processed for your new email address.',
    pendingEmail: normalizedNewEmail,
  };
}

export async function confirmEmailChange(rawToken) {
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  let oldEmail = null;
  let updatedUser = null;

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const tokenDoc = await AuthToken.findOneAndUpdate(
        {
          tokenHash,
          type: 'email_change',
          consumedAt: null,
          expiresAt: { $gt: now },
        },
        { $set: { consumedAt: now } },
        { returnDocument: 'after', session: dbSession }
      );

      if (!tokenDoc || !tokenDoc.metadata?.newEmail) {
        throw new AppError(
          'Email change link is invalid or has expired.',
          400,
          'INVALID_EMAIL_CHANGE_TOKEN'
        );
      }

      const newEmail = tokenDoc.metadata.newEmail;
      const conflict = await User.findOne({
        email: newEmail,
        _id: { $ne: tokenDoc.user },
      })
        .select('_id')
        .session(dbSession)
        .lean();

      if (conflict) {
        throw new AppError('This email address is already in use.', 409, 'EMAIL_TAKEN');
      }

      const user = await User.findById(tokenDoc.user).session(dbSession);
      if (!user || user.isDeleted || user.isActive === false) {
        throw new AppError('Account not found or inactive.', 404, 'ACCOUNT_NOT_FOUND');
      }

      oldEmail = user.email;
      user.email = newEmail;
      user.emailVerified = true;
      user.emailVerifiedAt = now;
      user.pendingEmail = null;
      await user.save({ session: dbSession });
      updatedUser = user;

      await AuthToken.updateMany(
        { user: user._id, type: 'email_change', consumedAt: null },
        { $set: { consumedAt: now } },
        { session: dbSession }
      );

      // Revoke ALL active sessions to force reauthentication with updated email
      await Session.updateMany(
        { user: user._id, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: now } },
        { session: dbSession }
      );
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError('This email address is already in use.', 409, 'EMAIL_TAKEN');
    }
    throw err;
  } finally {
    await dbSession.endSession();
  }

  if (oldEmail && isEmailConfigured()) {
    try {
      await sendEmailChangedNotificationEmail({
        to: oldEmail,
        fullName: updatedUser?.fullName,
        newEmail: updatedUser?.email,
      });
    } catch (err) {
      console.error(
        '[AuthService] Email-changed notification failed:',
        err?.code || 'EMAIL_DELIVERY_FAILED'
      );
    }
  }

  return sanitizeUser(updatedUser);
}

export async function deactivateUserAccount({ userId, currentPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.isDeleted || user.isActive === false) {
    throw new AppError('Account not found or already inactive.', 401, 'ACCOUNT_INACTIVE');
  }

  const isCurrentValid = await comparePassword(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const now = new Date();
  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      await User.findByIdAndUpdate(
        user._id,
        {
          $set: {
            isActive: false,
            deactivatedAt: now,
            isOnline: false,
          },
        },
        { session: dbSession }
      );

      await Session.updateMany(
        { user: user._id, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: now } },
        { session: dbSession }
      );

      await AuthToken.updateMany(
        { user: user._id, consumedAt: null },
        { $set: { consumedAt: now } },
        { session: dbSession }
      );
    });
  } finally {
    await dbSession.endSession();
  }

  return { message: 'Account deactivated successfully. All sessions have been signed out.' };
}

export async function deleteUserAccount({ userId, currentPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.isDeleted) {
    throw new AppError('Account not found.', 404, 'ACCOUNT_NOT_FOUND');
  }

  const isCurrentValid = await comparePassword(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const now = new Date();
  const anonymizedSuffix = String(user._id).slice(-12).toLowerCase();
  const unusablePasswordHash = await hashPassword(generateRandomToken(24));

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      // Anonymize PII while preserving references for existing discussions/comments/communities/messages
      await User.findByIdAndUpdate(
        user._id,
        {
          $set: {
            fullName: 'Deleted User',
            username: `deleted_${anonymizedSuffix}`,
            email: `deleted_${String(user._id)}@deleted.invalid`,
            passwordHash: unusablePasswordHash,
            headline: '',
            bio: '',
            avatarUrl: '',
            pendingEmail: null,
            emailVerified: false,
            emailVerifiedAt: null,
            isOnline: false,
            lastSeenAt: null,
            isActive: false,
            isDeleted: true,
            deletedAt: now,
          },
        },
        { session: dbSession }
      );

      await Session.updateMany(
        { user: user._id, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: now } },
        { session: dbSession }
      );

      await AuthToken.deleteMany({ user: user._id }, { session: dbSession });
      await Notification.deleteMany({ recipient: user._id }, { session: dbSession });
      await Notification.updateMany(
        { actor: user._id },
        {
          $set: {
            actor: null,
            message: 'A deleted user performed an action on your content.',
          },
        },
        { session: dbSession }
      );
    });
  } finally {
    await dbSession.endSession();
  }

  return {
    message:
      'Your account has been permanently deleted and personal information removed. Community discussions and comments remain anonymized.',
  };
}
