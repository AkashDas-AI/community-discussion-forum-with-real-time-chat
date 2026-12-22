import { z } from 'zod';

export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'help',
  'api',
  'auth',
  'login',
  'register',
  'logout',
  'dashboard',
  'discussions',
  'communities',
  'chat',
  'profile',
  'moderator',
  'mod',
  'null',
  'undefined',
]);

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(72, 'Password cannot exceed 72 characters')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password cannot exceed 72 bytes'
  )
  .refine((value) => /[a-z]/.test(value), 'Password must contain at least one lowercase letter')
  .refine((value) => /[A-Z]/.test(value), 'Password must contain at least one uppercase letter')
  .refine((value) => /\d/.test(value), 'Password must contain at least one number');

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username cannot exceed 30 characters')
    .regex(/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores')
    .refine(
      (val) => !RESERVED_USERNAMES.has(val),
      'This username is reserved and cannot be used'
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email cannot exceed 254 characters')
    .email('Please provide a valid email address'),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email cannot exceed 254 characters')
    .email('Please provide a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(72, 'Password cannot exceed 72 characters')
    .refine(
      (value) => Buffer.byteLength(value, 'utf8') <= 72,
      'Password cannot exceed 72 bytes'
    ),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Verification token is required').max(256),
});

export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email cannot exceed 254 characters')
    .email('Please provide a valid email address'),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email cannot exceed 254 characters')
    .email('Please provide a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Reset token is required').max(256),
  password: passwordSchema,
});

const currentPasswordSchema = z
  .string()
  .min(1, 'Current password is required')
  .max(72, 'Password cannot exceed 72 characters')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password cannot exceed 72 bytes'
  );

export const changePasswordSchema = z.object({
  currentPassword: currentPasswordSchema,
  newPassword: passwordSchema,
});

export const changeEmailSchema = z.object({
  currentPassword: currentPasswordSchema,
  newEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email cannot exceed 254 characters')
    .email('Please provide a valid email address'),
});

export const deactivateAccountSchema = z.object({
  currentPassword: currentPasswordSchema,
});

export const deleteAccountSchema = z.object({
  currentPassword: currentPasswordSchema,
  confirmation: z.literal('DELETE', {
    error: 'Type DELETE to confirm permanent account deletion.',
  }),
});
