import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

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
    // Reserved for Phase 4 (MongoDB) and Phase 5 (JWT) — optional during Phase 3
    MONGODB_URI: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must start with mongodb:// or mongodb+srv://')
        .optional()
    ),
    JWT_SECRET: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .min(32, 'JWT_SECRET must be at least 32 characters long')
        .optional()
    ),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('7d'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.CLIENT_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLIENT_URL'],
        message: 'CLIENT_URL is required in production mode.',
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
  jwtSecret: data.JWT_SECRET || '',
  jwtExpiresIn: data.JWT_EXPIRES_IN,
};
