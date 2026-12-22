import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export function createRateLimiter({
  windowMs = env.rateLimitWindowMs,
  max = env.rateLimitMax,
  code = 'RATE_LIMIT_EXCEEDED',
  message = 'Too many requests, please try again later.',
} = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code,
          message,
        },
      });
    },
  });
}

export const apiRateLimiter = createRateLimiter({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  code: 'API_RATE_LIMIT_EXCEEDED',
  message: 'Too many API requests from this IP, please try again later.',
});

// Prepared for Phase 5 authentication routes (not mounted until auth routes exist)
export const authRateLimiter = createRateLimiter({
  windowMs: env.rateLimitWindowMs,
  max: env.authRateLimitMax,
  code: 'AUTH_RATE_LIMIT_EXCEEDED',
  message: 'Too many authentication attempts from this IP, please try again later.',
});
