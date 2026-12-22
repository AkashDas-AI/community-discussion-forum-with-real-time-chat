import { env } from '../config/env.js';
import {
  changeUserPassword,
  confirmEmailChange,
  deactivateUserAccount,
  deleteUserAccount,
  getCurrentUser,
  loginUser,
  logoutAllUserSessions,
  logoutUser,
  refreshUserSession,
  registerUser,
  requestEmailChange,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  verifyEmailToken,
} from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { clearAuthCookies, setAuthCookies } from '../utils/tokens.js';

export async function register(req, res, next) {
  try {
    const { user, verificationEmailSent } = await registerUser(req.validated?.body || req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: verificationEmailSent
        ? 'Account registered successfully. Please check your email to verify your account.'
        : 'Account registered successfully. Verification email could not be sent yet.',
      data: { user, verificationEmailSent },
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

export async function verifyEmail(req, res, next) {
  try {
    const user = await verifyEmailToken((req.validated?.body || req.body).token);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Email address verified successfully.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function resendVerification(req, res, next) {
  try {
    const result = await resendVerificationEmail(
      (req.validated?.body || req.body).email
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
    });
  } catch (err) {
    return next(err);
  }
}

export async function verificationStatus(req, res, next) {
  try {
    const user = await getCurrentUser(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      data: {
        emailVerified: user.emailVerified,
        emailVerifiedAt: user.emailVerifiedAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const result = await requestPasswordReset(
      (req.validated?.body || req.body).email
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const result = await resetPasswordWithToken(req.validated?.body || req.body);
    clearAuthCookies(res);
    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const result = await changeUserPassword({
      userId: req.user.id,
      sessionId: req.sessionId,
      ...(req.validated?.body || req.body),
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
    });
  } catch (err) {
    return next(err);
  }
}

export async function changeEmail(req, res, next) {
  try {
    const result = await requestEmailChange({
      userId: req.user.id,
      ...(req.validated?.body || req.body),
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
      data: { pendingEmail: result.pendingEmail },
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyEmailChange(req, res, next) {
  try {
    const user = await confirmEmailChange((req.validated?.body || req.body).token);
    clearAuthCookies(res);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Email address updated successfully. Please sign in again.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deactivateAccount(req, res, next) {
  try {
    const result = await deactivateUserAccount({
      userId: req.user.id,
      ...(req.validated?.body || req.body),
    });
    clearAuthCookies(res);
    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAccount(req, res, next) {
  try {
    const result = await deleteUserAccount({
      userId: req.user.id,
      ...(req.validated?.body || req.body),
    });
    clearAuthCookies(res);
    return sendSuccess(res, {
      statusCode: 200,
      message: result.message,
    });
  } catch (err) {
    return next(err);
  }
}
