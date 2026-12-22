import { env } from '../config/env.js';
import { Session, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sanitizeUser, verifyAccessToken } from '../utils/tokens.js';

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[env.auth.accessCookieName];
    if (!token) {
      return next(new AppError('Authentication required.', 401, 'AUTHENTICATION_REQUIRED'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      const isExpired = err?.name === 'TokenExpiredError';
      return next(
        new AppError(
          isExpired ? 'Access token has expired.' : 'Invalid access token.',
          401,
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
      return next(new AppError('Session is invalid or has expired.', 401, 'SESSION_INVALID'));
    }

    const user = await User.findById(payload.sub);
    if (!user || user.isDeleted) {
      return next(new AppError('Account not found.', 401, 'ACCOUNT_NOT_FOUND'));
    }
    if (user.isActive === false) {
      return next(new AppError('This account has been deactivated.', 401, 'ACCOUNT_INACTIVE'));
    }

    req.user = sanitizeUser(user);
    req.sessionId = String(session._id);
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'AUTHENTICATION_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
      );
    }
    return next();
  };
}

export function requireVerifiedEmail(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'AUTHENTICATION_REQUIRED'));
  }
  if (!req.user.emailVerified) {
    return next(
      new AppError(
        'Please verify your email address to access this feature.',
        403,
        'EMAIL_NOT_VERIFIED'
      )
    );
  }
  return next();
}
