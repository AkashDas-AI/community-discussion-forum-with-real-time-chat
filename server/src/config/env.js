import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .url('CLIENT_URL must be a valid URL (e.g., http://localhost:5173)')
        .optional()
    ),
    API_PREFIX: z
      .string()
      .trim()
      .regex(/^\/[a-zA-Z0-9/_-]*$/, 'API_PREFIX must start with "/"')
      .default('/api/v1'),
    JSON_BODY_LIMIT: z
      .string()
      .trim()
      .regex(/^\d+(b|kb|mb)$/i, 'JSON_BODY_LIMIT must be a size like 100kb or 1mb')
      .default('100kb'),
    TRUST_PROXY: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .refine(
          (val) => val === 'false' || /^[1-9]\d*$/.test(val),
          'TRUST_PROXY must be "false" or a positive integer (e.g., 1)'
        )
        .transform((val) => (val === 'false' ? false : Number.parseInt(val, 10)))
        .default(false)
    ),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
    // MongoDB configuration (Phase 4)
    MONGODB_URI: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must start with mongodb:// or mongodb+srv://')
        .optional()
    ),
    MONGODB_DB_NAME: z
      .string()
      .trim()
      .min(1, 'MONGODB_DB_NAME must not be empty')
      .max(64, 'MONGODB_DB_NAME must be 64 characters or fewer')
      .regex(/^[a-zA-Z0-9_-]+$/, 'MONGODB_DB_NAME may only contain letters, numbers, underscores, and hyphens')
      .default('community_forum'),
    MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(5000),
    MONGODB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    MONGODB_MAX_RETRIES: z.coerce.number().int().min(0).max(10).default(3),
    MONGODB_RETRY_DELAY_MS: z.coerce.number().int().min(100).max(30000).default(2000),
    // JWT & Cookie Authentication configuration (Phase 5)
    JWT_SECRET: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .min(32, 'JWT_SECRET must be at least 32 characters long')
        .optional()
    ),
    JWT_ACCESS_EXPIRES_IN: z.string().trim().min(1).default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().trim().min(1).default('7d'),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('7d'),
    ACCESS_COOKIE_NAME: z.string().trim().min(1).default('access_token'),
    REFRESH_COOKIE_NAME: z.string().trim().min(1).default('refresh_token'),
    CSRF_COOKIE_NAME: z.string().trim().min(1).default('csrf_token'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_SECURE: z.preprocess(
      emptyToUndefined,
      z
        .enum(['true', 'false'])
        .transform((val) => val === 'true')
        .optional()
    ),
    COOKIE_DOMAIN: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    // Email Verification & Password Recovery (Phase 5 Task 2 — optional SMTP in dev)
    EMAIL_VERIFICATION_EXPIRES_IN: z.string().trim().min(1).default('24h'),
    PASSWORD_RESET_EXPIRES_IN: z.string().trim().min(1).default('30m'),
    SMTP_HOST: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: z.preprocess(
      emptyToUndefined,
      z
        .enum(['true', 'false'])
        .transform((val) => val === 'true')
        .default(false)
    ),
    SMTP_USER: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    SMTP_PASSWORD: z.preprocess(emptyToUndefined, z.string().optional()),
    SMTP_FROM: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  })
  .superRefine((data, ctx) => {
    const effectiveCookieSecure =
      typeof data.COOKIE_SECURE === 'boolean'
        ? data.COOKIE_SECURE
        : data.NODE_ENV === 'production';

    if (data.NODE_ENV === 'production' && !data.CLIENT_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLIENT_URL'],
        message: 'CLIENT_URL is required in production mode.',
      });
    }
    if (data.NODE_ENV === 'production' && !data.MONGODB_URI) {
      ctx.addIssue({
        code: 'custom',
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required in production mode.',
      });
    }
    if (data.NODE_ENV === 'production' && !data.JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET is required in production mode.',
      });
    }
    if (data.COOKIE_SAME_SITE === 'none' && !effectiveCookieSecure) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is "none".',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formattedErrors = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'ENV'}: ${issue.message}`)
    .join('\n');

  console.error(`Invalid environment configuration:\n${formattedErrors}`);
  process.exit(1);
}

const data = parsed.data;
const cookieSecure =
  typeof data.COOKIE_SECURE === 'boolean'
    ? data.COOKIE_SECURE
    : data.NODE_ENV === 'production';

export const env = {
  nodeEnv: data.NODE_ENV,
  isProduction: data.NODE_ENV === 'production',
  port: data.PORT,
  clientUrl: data.CLIENT_URL || 'http://localhost:5173',
  apiPrefix: data.API_PREFIX,
  jsonLimit: data.JSON_BODY_LIMIT,
  trustProxy: data.TRUST_PROXY,
  rateLimitWindowMs: data.RATE_LIMIT_WINDOW_MS,
  rateLimitMax: data.RATE_LIMIT_MAX,
  authRateLimitMax: data.AUTH_RATE_LIMIT_MAX,
  mongodbUri: data.MONGODB_URI || '',
  mongodb: {
    uri: data.MONGODB_URI || '',
    dbName: data.MONGODB_DB_NAME,
    serverSelectionTimeoutMS: data.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
    connectTimeoutMS: data.MONGODB_CONNECT_TIMEOUT_MS,
    maxRetries: data.MONGODB_MAX_RETRIES,
    retryDelayMs: data.MONGODB_RETRY_DELAY_MS,
  },
  jwtSecret: data.JWT_SECRET || '',
  jwtExpiresIn: data.JWT_EXPIRES_IN,
  auth: {
    jwtSecret: data.JWT_SECRET || '',
    accessExpiresIn: data.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: data.JWT_REFRESH_EXPIRES_IN,
    accessCookieName: data.ACCESS_COOKIE_NAME,
    refreshCookieName: data.REFRESH_COOKIE_NAME,
    csrfCookieName: data.CSRF_COOKIE_NAME,
    cookieSameSite: data.COOKIE_SAME_SITE,
    cookieSecure,
    cookieDomain: data.COOKIE_DOMAIN || undefined,
    emailVerificationExpiresIn: data.EMAIL_VERIFICATION_EXPIRES_IN,
    passwordResetExpiresIn: data.PASSWORD_RESET_EXPIRES_IN,
  },
  email: {
    host: data.SMTP_HOST || '',
    port: data.SMTP_PORT,
    secure: data.SMTP_SECURE,
    user: data.SMTP_USER || '',
    password: data.SMTP_PASSWORD || '',
    from: data.SMTP_FROM || '',
  },
};
