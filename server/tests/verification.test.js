import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AuthToken, Session, User } from '../src/models/index.js';
import { requireVerifiedEmail } from '../src/middleware/auth.middleware.js';
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
  setEmailTransportForTesting,
} from '../src/services/email.service.js';
import {
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  verifyEmailToken,
} from '../src/services/auth.service.js';
import {
  forgotPasswordSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../src/validators/auth.validators.js';
import { comparePassword } from '../src/utils/password.js';

function runMiddleware(mw, req) {
  return new Promise((resolve) => {
    mw(req, {}, (err) => resolve(err || null));
  });
}

describe('AuthToken model schema', () => {
  it('hides tokenHash by default and defines TTL index on expiresAt', () => {
    assert.equal(AuthToken.schema.path('tokenHash').options.select, false);
    const ttlIndex = AuthToken.schema
      .indexes()
      .find(([fields, opts]) => fields.expiresAt === 1 && opts?.expireAfterSeconds === 0);
    assert.ok(ttlIndex, 'Expected TTL index on expiresAt');
  });
});

describe('Verification and recovery validators', () => {
  it('validates tokens and emails accurately', () => {
    assert.equal(verifyEmailSchema.safeParse({ token: 'a'.repeat(32) }).success, true);
    assert.equal(verifyEmailSchema.safeParse({ token: 'short' }).success, false);
    assert.equal(resendVerificationSchema.safeParse({ email: 'TEST@Example.com' }).data.email, 'test@example.com');
    assert.equal(forgotPasswordSchema.safeParse({ email: 'bad' }).success, false);
    assert.equal(
      resetPasswordSchema.safeParse({ token: 'a'.repeat(32), password: 'NewPassword1' }).success,
      true
    );
    assert.equal(
      resetPasswordSchema.safeParse({ token: 'a'.repeat(32), password: 'weak' }).success,
      false
    );
  });
});

describe('requireVerifiedEmail middleware', () => {
  it('blocks unauthenticated and unverified users and allows verified users', async () => {
    assert.equal((await runMiddleware(requireVerifiedEmail, {}))?.statusCode, 401);
    const unverifiedErr = await runMiddleware(requireVerifiedEmail, {
      user: { id: 'u1', emailVerified: false },
    });
    assert.equal(unverifiedErr?.statusCode, 403);
    assert.equal(unverifiedErr?.code, 'EMAIL_NOT_VERIFIED');
    assert.equal(
      await runMiddleware(requireVerifiedEmail, { user: { id: 'u1', emailVerified: true } }),
      null
    );
  });
});

describe('Email service', () => {
  it('returns 503 when SMTP is not configured', async () => {
    setEmailTransportForTesting(null);
    await assert.rejects(
      () => sendVerificationEmail({ to: 'a@b.com', fullName: 'A', token: 'tok123456789012345' }),
      (err) => err.statusCode === 503 && err.code === 'EMAIL_SERVICE_UNAVAILABLE'
    );
  });

  it('builds verification and reset messages and maps delivery errors to 502', async () => {
    const sent = [];
    setEmailTransportForTesting({
      sendMail: async (msg) => {
        sent.push(msg);
      },
    });
    try {
      await sendVerificationEmail({ to: 'a@b.com', fullName: 'Akash', token: 'ver_token_123456' });
      await sendPasswordResetEmail({ to: 'a@b.com', fullName: 'Akash', token: 'rst_token_123456' });
      assert.equal(sent.length, 2);
      assert.match(sent[0].text, /\/verify-email\?token=ver_token_123456/);
      assert.match(sent[1].text, /\/reset-password\?token=rst_token_123456/);

      setEmailTransportForTesting({
        sendMail: async () => {
          throw new Error('SMTP connection refused');
        },
      });
      await assert.rejects(
        () => sendPasswordResetEmail({ to: 'a@b.com', fullName: 'Akash', token: 'rst_token_123456' }),
        (err) => err.statusCode === 502 && err.code === 'EMAIL_DELIVERY_FAILED'
      );
    } finally {
      setEmailTransportForTesting(null);
    }
  });
});

describe('Email verification and password recovery service flows', () => {
  it('verifies email atomically and rejects invalid/consumed tokens', async () => {
    const origFindOneAndUpdate = AuthToken.findOneAndUpdate;
    const origUserUpdate = User.findByIdAndUpdate;
    const origUpdateMany = AuthToken.updateMany;

    try {
      AuthToken.findOneAndUpdate = async () => ({ user: 'u-1' });
      User.findByIdAndUpdate = async (_id, update) => ({
        _id: 'u-1',
        fullName: 'Akash',
        username: 'akash',
        email: 'a@b.com',
        role: 'user',
        emailVerified: update.$set.emailVerified,
        emailVerifiedAt: update.$set.emailVerifiedAt,
      });
      AuthToken.updateMany = async () => ({});

      const verifiedUser = await verifyEmailToken('v'.repeat(32));
      assert.equal(verifiedUser.emailVerified, true);
      assert.ok(verifiedUser.emailVerifiedAt);

      AuthToken.findOneAndUpdate = async () => null;
      await assert.rejects(
        () => verifyEmailToken('v'.repeat(32)),
        (err) => err.statusCode === 400 && err.code === 'INVALID_VERIFICATION_TOKEN'
      );
    } finally {
      AuthToken.findOneAndUpdate = origFindOneAndUpdate;
      User.findByIdAndUpdate = origUserUpdate;
      AuthToken.updateMany = origUpdateMany;
    }
  });

  it('returns generic messages for missing users on resend and forgot-password', async () => {
    setEmailTransportForTesting({ sendMail: async () => {} });
    const origFindOne = User.findOne;
    try {
      User.findOne = async () => null;
      const resendRes = await resendVerificationEmail('missing@example.com');
      const forgotRes = await requestPasswordReset('missing@example.com');
      assert.match(resendRes.message, /If an unverified account exists/i);
      assert.match(forgotRes.message, /If an account exists/i);
    } finally {
      User.findOne = origFindOne;
      setEmailTransportForTesting(null);
    }
  });

  it('resets password atomically, hashes password, and revokes all active sessions', async () => {
    const origTokenUpdate = AuthToken.findOneAndUpdate;
    const origTokenMany = AuthToken.updateMany;
    const origUserUpdate = User.findByIdAndUpdate;
    const origSessionMany = Session.updateMany;

    let savedHash = '';
    let sessionsRevoked = false;

    try {
      AuthToken.findOneAndUpdate = async () => ({ user: 'u-1' });
      User.findByIdAndUpdate = async (_id, update) => {
        savedHash = update.$set.passwordHash;
        return { _id: 'u-1' };
      };
      AuthToken.updateMany = async () => ({});
      Session.updateMany = async (filter, update) => {
        if (filter.user === 'u-1' && update.$set.isRevoked === true) {
          sessionsRevoked = true;
        }
        return {};
      };

      const res = await resetPasswordWithToken({
        token: 'r'.repeat(32),
        password: 'NewStrongPass1',
      });
      assert.match(res.message, /reset successfully/i);
      assert.equal(await comparePassword('NewStrongPass1', savedHash), true);
      assert.equal(sessionsRevoked, true);

      // Concurrent or reused token rejected
      AuthToken.findOneAndUpdate = async () => null;
      await assert.rejects(
        () => resetPasswordWithToken({ token: 'r'.repeat(32), password: 'NewStrongPass1' }),
        (err) => err.statusCode === 400 && err.code === 'INVALID_RESET_TOKEN'
      );
    } finally {
      AuthToken.findOneAndUpdate = origTokenUpdate;
      AuthToken.updateMany = origTokenMany;
      User.findByIdAndUpdate = origUserUpdate;
      Session.updateMany = origSessionMany;
    }
  });
});
