import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { AuthToken, Session, User } from '../src/models/index.js';
import { env } from '../src/config/env.js';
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
    const origHost = env.email.host;
    env.email.host = '';
    setEmailTransportForTesting(null);
    try {
      await assert.rejects(
        () => sendVerificationEmail({ to: 'a@b.com', fullName: 'A', token: 'tok123456789012345' }),
        (err) => err.statusCode === 503 && err.code === 'EMAIL_SERVICE_UNAVAILABLE'
      );
    } finally {
      env.email.host = origHost;
    }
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

  it('prevents account enumeration across unknown, SMTP failure, and successful forgot-password calls', async () => {
    const origFindOne = User.findOne;
    const origUpdateMany = AuthToken.updateMany;
    const origCreate = AuthToken.create;
    const fakeUser = { _id: 'u-1', fullName: 'Akash', email: 'akash@example.com' };

    const origHost = env.email.host;

    try {
      // 1) SMTP unavailable -> 503 identically before DB lookup
      env.email.host = '';
      setEmailTransportForTesting(null);
      await assert.rejects(
        () => requestPasswordReset('unknown@example.com'),
        (err) => err.statusCode === 503 && err.code === 'EMAIL_SERVICE_UNAVAILABLE'
      );

      // 2) Unknown email -> generic response
      setEmailTransportForTesting({ sendMail: async () => {} });
      User.findOne = async () => null;
      const unknownRes = await requestPasswordReset('missing@example.com');
      const resendUnknownRes = await resendVerificationEmail('missing@example.com');
      assert.match(resendUnknownRes.message, /If an unverified account exists.*processed/i);

      // 3) Existing email + successful dispatch -> identical generic response
      User.findOne = async () => fakeUser;
      AuthToken.updateMany = async () => ({});
      AuthToken.create = async () => ({});
      const successRes = await requestPasswordReset('akash@example.com');
      assert.equal(successRes.message, unknownRes.message);

      // 4) Existing email + SMTP delivery failure -> identical generic response (no 502 leak)
      setEmailTransportForTesting({
        sendMail: async () => {
          throw new Error('SMTP refused');
        },
      });
      const failureRes = await requestPasswordReset('akash@example.com');
      assert.equal(failureRes.message, unknownRes.message);
    } finally {
      User.findOne = origFindOne;
      AuthToken.updateMany = origUpdateMany;
      AuthToken.create = origCreate;
      env.email.host = origHost;
      setEmailTransportForTesting(null);
    }
  });

  it('resets password in a transaction, revokes sessions, and ends session on failure', async () => {
    const origStartSession = mongoose.startSession;
    const origTokenUpdate = AuthToken.findOneAndUpdate;
    const origTokenMany = AuthToken.updateMany;
    const origUserUpdate = User.findByIdAndUpdate;
    const origSessionMany = Session.updateMany;

    let savedHash = '';
    let sessionsRevoked = false;
    let sessionEndedCount = 0;

    const fakeDbSession = {
      withTransaction: async (fn) => fn(),
      endSession: async () => {
        sessionEndedCount += 1;
      },
    };

    try {
      mongoose.startSession = async () => fakeDbSession;
      AuthToken.findOneAndUpdate = async (_filter, _update, opts) => {
        assert.equal(opts.session, fakeDbSession);
        return { user: 'u-1' };
      };
      User.findByIdAndUpdate = async (_id, update, opts) => {
        assert.equal(opts.session, fakeDbSession);
        savedHash = update.$set.passwordHash;
        return { _id: 'u-1' };
      };
      AuthToken.updateMany = async (_filter, _update, opts) => {
        assert.equal(opts.session, fakeDbSession);
        return {};
      };
      Session.updateMany = async (filter, update, opts) => {
        assert.equal(opts.session, fakeDbSession);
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
      assert.equal(sessionEndedCount, 1);

      // Concurrent or reused token rejected and session ended
      AuthToken.findOneAndUpdate = async () => null;
      await assert.rejects(
        () => resetPasswordWithToken({ token: 'r'.repeat(32), password: 'NewStrongPass1' }),
        (err) => err.statusCode === 400 && err.code === 'INVALID_RESET_TOKEN'
      );
      assert.equal(sessionEndedCount, 2);

      // Failure during session revocation propagates and still ends session
      AuthToken.findOneAndUpdate = async () => ({ user: 'u-1' });
      Session.updateMany = async () => {
        throw new Error('DB write failed');
      };
      await assert.rejects(
        () => resetPasswordWithToken({ token: 'r'.repeat(32), password: 'NewStrongPass1' }),
        /DB write failed/
      );
      assert.equal(sessionEndedCount, 3);
    } finally {
      mongoose.startSession = origStartSession;
      AuthToken.findOneAndUpdate = origTokenUpdate;
      AuthToken.updateMany = origTokenMany;
      User.findByIdAndUpdate = origUserUpdate;
      Session.updateMany = origSessionMany;
    }
  });
});
