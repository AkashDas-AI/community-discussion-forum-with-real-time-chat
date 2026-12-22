import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

let customTransport = null;

export function setEmailTransportForTesting(transport) {
  customTransport = transport;
}

export function isEmailConfigured() {
  if (customTransport) return true;
  return Boolean(
    env.email.host &&
      env.email.user &&
      env.email.password &&
      env.email.from
  );
}

function getTransporter() {
  if (customTransport) {
    return customTransport;
  }

  if (!isEmailConfigured()) {
    throw new AppError(
      'Email delivery service is not configured.',
      503,
      'EMAIL_SERVICE_UNAVAILABLE'
    );
  }

  return nodemailer.createTransport({
    host: env.email.host,
    port: env.email.port,
    secure: env.email.secure,
    auth: {
      user: env.email.user,
      pass: env.email.password,
    },
  });
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendEmail({ to, subject, text, html }) {
  const transporter = getTransporter();
  const from = env.email.from || 'no-reply@localhost';

  try {
    await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });
  } catch {
    throw new AppError(
      'Failed to send email. Please try again later.',
      502,
      'EMAIL_DELIVERY_FAILED'
    );
  }
}

export async function sendVerificationEmail({ to, fullName, token }) {
  const verifyUrl = `${env.clientUrl.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(token)}`;
  const safeName = escapeHtml(fullName || 'Member');
  const safeUrl = escapeHtml(verifyUrl);

  return sendEmail({
    to,
    subject: 'Verify your Community Forum email address',
    text: `Hello ${fullName || 'Member'},\n\nPlease verify your email address by opening the link below (valid for ${env.auth.emailVerificationExpiresIn}):\n${verifyUrl}\n\nIf you did not create this account, you can ignore this email.`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; color: #0F172A; line-height: 1.5; max-width: 560px;">
        <h2 style="margin-bottom: 12px;">Verify your email address</h2>
        <p>Hello ${safeName},</p>
        <p>Please confirm your email address to unlock all Community Forum features. This link expires in ${escapeHtml(env.auth.emailVerificationExpiresIn)}.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background: #4F46E5; color: #FFFFFF; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Verify Email
          </a>
        </p>
        <p style="color: #64748B; font-size: 13px;">If you did not create this account, you can safely ignore this message.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail({ to, fullName, token }) {
  const resetUrl = `${env.clientUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
  const safeName = escapeHtml(fullName || 'Member');
  const safeUrl = escapeHtml(resetUrl);

  return sendEmail({
    to,
    subject: 'Reset your Community Forum password',
    text: `Hello ${fullName || 'Member'},\n\nWe received a request to reset your password. Open the link below to choose a new password (valid for ${env.auth.passwordResetExpiresIn}):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; color: #0F172A; line-height: 1.5; max-width: 560px;">
        <h2 style="margin-bottom: 12px;">Reset your password</h2>
        <p>Hello ${safeName},</p>
        <p>We received a request to reset your password. This single-use link expires in ${escapeHtml(env.auth.passwordResetExpiresIn)}.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background: #4F46E5; color: #FFFFFF; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="color: #64748B; font-size: 13px;">If you did not request a password reset, no action is needed and your account remains secure.</p>
      </div>
    `,
  });
}
