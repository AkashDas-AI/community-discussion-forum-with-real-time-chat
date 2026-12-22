import { Router } from 'express';
import {
  changeEmail,
  changePassword,
  deactivateAccount,
  deleteAccount,
  forgotPassword,
  login,
  logout,
  logoutAll,
  me,
  refresh,
  register,
  resendVerification,
  resetPassword,
  verificationStatus,
  verifyEmail,
  verifyEmailChange,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireCsrf } from '../middleware/csrf.middleware.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changeEmailSchema,
  changePasswordSchema,
  deactivateAccountSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/auth.validators.js';

const router = Router();

router.post('/register', authRateLimiter, validate({ body: registerSchema }), register);
router.post('/login', authRateLimiter, validate({ body: loginSchema }), login);
router.post('/refresh', authRateLimiter, requireCsrf, refresh);
router.post('/logout', requireCsrf, logout);
router.post('/logout-all', requireAuth, requireCsrf, logoutAll);
router.get('/me', requireAuth, me);

router.post('/verify-email', authRateLimiter, validate({ body: verifyEmailSchema }), verifyEmail);
router.post(
  '/resend-verification',
  authRateLimiter,
  validate({ body: resendVerificationSchema }),
  resendVerification
);
router.get('/verification-status', requireAuth, verificationStatus);
router.post(
  '/forgot-password',
  authRateLimiter,
  validate({ body: forgotPasswordSchema }),
  forgotPassword
);
router.post(
  '/reset-password',
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  resetPassword
);
router.post(
  '/change-password',
  requireAuth,
  requireCsrf,
  authRateLimiter,
  validate({ body: changePasswordSchema }),
  changePassword
);
router.post(
  '/change-email',
  requireAuth,
  requireCsrf,
  authRateLimiter,
  validate({ body: changeEmailSchema }),
  changeEmail
);
router.post(
  '/verify-email-change',
  authRateLimiter,
  validate({ body: verifyEmailSchema }),
  verifyEmailChange
);
router.post(
  '/deactivate',
  requireAuth,
  requireCsrf,
  authRateLimiter,
  validate({ body: deactivateAccountSchema }),
  deactivateAccount
);
router.delete(
  '/account',
  requireAuth,
  requireCsrf,
  authRateLimiter,
  validate({ body: deleteAccountSchema }),
  deleteAccount
);

export default router;
