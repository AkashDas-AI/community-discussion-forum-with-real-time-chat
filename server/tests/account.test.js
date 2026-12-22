import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { AuthToken, Notification, Session, User } from '../src/models/index.js';
import {
  changeUserPassword,
  confirmEmailChange,
  deactivateUserAccount,
  deleteUserAccount,
  requestEmailChange,
} from '../src/services/auth.service.js';
import { setEmailTransportForTesting } from '../src/services/email.service.js';
import { requireAuth } from '../src/middleware/auth.middleware.js';
import {
  changeEmailSchema,
  changePasswordSchema,
  deactivateAccountSchema,
  deleteAccountSchema,
} from '../src/validators/auth.validators.js';
import { comparePassword, hashPassword } from '../src/utils/password.js';
import { signAccessToken } from '../src/utils/tokens.js';
import { env } from '../src/config/env.js';

function runMiddleware(mw, req) {
  return new Promise((resolve) => {
    mw(req, {}, (err) => resolve(err || null));
  });
}

describe('Account management Zod 4 validators', () => {
  it('validates change-password, change-email, deactivate, and delete confirmation', () => {
    assert.equal(
      changePasswordSchema.safeParse({ currentPassword: 'OldPassword1', newPassword: 'NewPassword2' }).success,
      true
    );
    assert.equal(
      changePasswordSchema.safeParse({ currentPassword: 'OldPassword1', newPassword: 'weak' }).success,
      false
    );
    assert.equal(
      changeEmailSchema.safeParse({ currentPassword: 'OldPassword1', newEmail: 'NEW@Example.COM' }).data.newEmail,
      'new@example.com'
    );
    assert.equal(deactivateAccountSchema.safeParse({ currentPassword: '' }).success, false);
    assert.equal(
      deleteAccountSchema.safeParse({ currentPassword: 'OldPassword1', confirmation: 'delete' }).success,
      false
    );
    assert.equal(
      deleteAccountSchema.safeParse({ currentPassword: 'OldPassword1', confirmation: 'DELETE' }).success,
      true
    );
  });
});

describe('Password change service', () => {
  it('rejects wrong password, rejects reuse, updates hash, and revokes other sessions', async () => {
    const existingHash = await hashPassword('OldPassword1');
    const origFindById = User.findById;
    const origSessionMany = Session.updateMany;

    let savedHash = existingHash;
    let capturedSessionFilter = null;

    const fakeUser = {
      _id: 'u-1',
      email: 'a@b.com',
      fullName: 'Akash',
      isActive: true,
      isDeleted: false,
      passwordHash: existingHash,
      save: async function () {
        savedHash = this.passwordHash;
      },
    };

    try {
      setEmailTransportForTesting({ sendMail: async () => {} });
      User.findById = () => ({ select: async () => fakeUser });
      Session.updateMany = async (filter) => {
        capturedSessionFilter = filter;
        return {};
      };

      await assert.rejects(
        () =>
          changeUserPassword({
            userId: 'u-1',
            sessionId: 's-current',
            currentPassword: 'WrongPassword1',
            newPassword: 'NewPassword2',
          }),
        (err) => err.statusCode === 401 && err.code === 'INVALID_CURRENT_PASSWORD'
      );

      await assert.rejects(
        () =>
          changeUserPassword({
            userId: 'u-1',
            sessionId: 's-current',
            currentPassword: 'OldPassword1',
            newPassword: 'OldPassword1',
          }),
        (err) => err.statusCode === 400 && err.code === 'PASSWORD_REUSE'
      );

      const res = await changeUserPassword({
        userId: 'u-1',
        sessionId: 's-current',
        currentPassword: 'OldPassword1',
        newPassword: 'NewPassword2',
      });
      assert.match(res.message, /Password changed successfully/i);
      assert.equal(await comparePassword('NewPassword2', savedHash), true);
      assert.equal(capturedSessionFilter._id.$ne, 's-current');
    } finally {
      User.findById = origFindById;
      Session.updateMany = origSessionMany;
      setEmailTransportForTesting(null);
    }
  });
});

describe('Email change workflow', () => {
  it('validates duplicates and sets pendingEmail, then confirms transactionally', async () => {
    const existingHash = await hashPassword('CurrentPass1');
    const origFindById = User.findById;
    const origFindOne = User.findOne;
    const origStartSession = mongoose.startSession;
    const origTokenUpdateMany = AuthToken.updateMany;
    const origTokenCreate = AuthToken.create;
    const origTokenFindOneAndUpdate = AuthToken.findOneAndUpdate;
    const origSessionUpdateMany = Session.updateMany;

    const fakeUser = {
      _id: 'u-1',
      email: 'old@example.com',
      fullName: 'Akash',
      username: 'akash',
      role: 'user',
      isActive: true,
      isDeleted: false,
      pendingEmail: null,
      passwordHash: existingHash,
      save: async function () {
        return this;
      },
    };

    const fakeDbSession = {
      withTransaction: async (fn) => fn(),
      endSession: async () => {},
    };

    let sessionsRevoked = false;

    try {
      setEmailTransportForTesting({ sendMail: async () => {} });
      User.findById = () => ({
        select: async () => fakeUser,
        session: async () => fakeUser,
      });
      User.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: 'other-user' }),
          session: () => ({ lean: async () => null }),
        }),
      });

      await assert.rejects(
        () =>
          requestEmailChange({
            userId: 'u-1',
            currentPassword: 'CurrentPass1',
            newEmail: 'old@example.com',
          }),
        (err) => err.statusCode === 400 && err.code === 'EMAIL_UNCHANGED'
      );

      await assert.rejects(
        () =>
          requestEmailChange({
            userId: 'u-1',
            currentPassword: 'CurrentPass1',
            newEmail: 'taken@example.com',
          }),
        (err) => err.statusCode === 409 && err.code === 'EMAIL_TAKEN'
      );

      User.findOne = () => ({
        select: () => ({
          lean: async () => null,
          session: () => ({ lean: async () => null }),
        }),
      });
      AuthToken.updateMany = async () => ({});
      AuthToken.create = async () => ({});

      const reqRes = await requestEmailChange({
        userId: 'u-1',
        currentPassword: 'CurrentPass1',
        newEmail: 'new@example.com',
      });
      assert.equal(reqRes.pendingEmail, 'new@example.com');
      assert.equal(fakeUser.pendingEmail, 'new@example.com');

      // Confirm email change transactionally
      mongoose.startSession = async () => fakeDbSession;
      AuthToken.findOneAndUpdate = async () => ({
        user: 'u-1',
        metadata: { newEmail: 'new@example.com' },
      });
      Session.updateMany = async () => {
        sessionsRevoked = true;
      };

      const updated = await confirmEmailChange('t'.repeat(32));
      assert.equal(updated.email, 'new@example.com');
      assert.equal(updated.emailVerified, true);
      assert.equal(updated.pendingEmail, null);
      assert.equal(sessionsRevoked, true);

      // Reused/expired token rejected
      AuthToken.findOneAndUpdate = async () => null;
      await assert.rejects(
        () => confirmEmailChange('t'.repeat(32)),
        (err) => err.statusCode === 400 && err.code === 'INVALID_EMAIL_CHANGE_TOKEN'
      );
    } finally {
      User.findById = origFindById;
      User.findOne = origFindOne;
      mongoose.startSession = origStartSession;
      AuthToken.updateMany = origTokenUpdateMany;
      AuthToken.create = origTokenCreate;
      AuthToken.findOneAndUpdate = origTokenFindOneAndUpdate;
      Session.updateMany = origSessionUpdateMany;
      setEmailTransportForTesting(null);
    }
  });
});

describe('Account deactivation and permanent deletion', () => {
  it('deactivates account, revokes sessions/tokens, and blocks requireAuth', async () => {
    const hash = await hashPassword('MySecret1');
    const origFindById = User.findById;
    const origFindByIdAndUpdate = User.findByIdAndUpdate;
    const origStartSession = mongoose.startSession;
    const origSessionMany = Session.updateMany;
    const origTokenMany = AuthToken.updateMany;
    const origSessionFindOne = Session.findOne;

    let userUpdate = null;
    let sessionsRevoked = false;
    let tokensInvalidated = false;

    try {
      User.findById = () => ({
        select: async () => ({ _id: 'u-1', isActive: true, isDeleted: false, passwordHash: hash }),
      });
      mongoose.startSession = async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => {},
      });
      User.findByIdAndUpdate = async (_id, update) => {
        userUpdate = update.$set;
      };
      Session.updateMany = async () => {
        sessionsRevoked = true;
      };
      AuthToken.updateMany = async () => {
        tokensInvalidated = true;
      };

      await deactivateUserAccount({ userId: 'u-1', currentPassword: 'MySecret1' });
      assert.equal(userUpdate.isActive, false);
      assert.equal(sessionsRevoked, true);
      assert.equal(tokensInvalidated, true);

      // Verify requireAuth rejects inactive user
      const access = signAccessToken({ userId: 'u-1', sessionId: 's-1' });
      Session.findOne = () => ({ lean: async () => ({ _id: 's-1' }) });
      User.findById = async () => ({ _id: 'u-1', isActive: false, isDeleted: false });
      const err = await runMiddleware(requireAuth, {
        cookies: { [env.auth.accessCookieName]: access },
      });
      assert.equal(err?.statusCode, 401);
      assert.equal(err?.code, 'ACCOUNT_INACTIVE');
    } finally {
      User.findById = origFindById;
      User.findByIdAndUpdate = origFindByIdAndUpdate;
      mongoose.startSession = origStartSession;
      Session.updateMany = origSessionMany;
      AuthToken.updateMany = origTokenMany;
      Session.findOne = origSessionFindOne;
    }
  });

  it('anonymizes PII on permanent deletion, deletes tokens/notifications, and revokes sessions', async () => {
    const hash = await hashPassword('MySecret1');
    const origFindById = User.findById;
    const origFindByIdAndUpdate = User.findByIdAndUpdate;
    const origStartSession = mongoose.startSession;
    const origSessionMany = Session.updateMany;
    const origTokenDelete = AuthToken.deleteMany;
    const origNotifDelete = Notification.deleteMany;
    const origNotifUpdateMany = Notification.updateMany;

    let anonymized = null;
    let tokensDeleted = false;
    let notifsDeleted = false;
    let actorNotifsScrubbed = false;
    let sessionsRevoked = false;

    try {
      User.findById = () => ({
        select: async () => ({ _id: '507f1f77bcf86cd799439011', isDeleted: false, passwordHash: hash }),
      });
      mongoose.startSession = async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => {},
      });
      User.findByIdAndUpdate = async (_id, update) => {
        anonymized = update.$set;
      };
      Session.updateMany = async () => {
        sessionsRevoked = true;
      };
      AuthToken.deleteMany = async () => {
        tokensDeleted = true;
      };
      Notification.deleteMany = async () => {
        notifsDeleted = true;
      };
      Notification.updateMany = async (filter, update) => {
        if (filter.actor === '507f1f77bcf86cd799439011' && update.$set.actor === null) {
          actorNotifsScrubbed = true;
        }
      };

      await deleteUserAccount({
        userId: '507f1f77bcf86cd799439011',
        currentPassword: 'MySecret1',
      });

      assert.equal(anonymized.fullName, 'Deleted User');
      assert.match(anonymized.username, /^deleted_/);
      assert.match(anonymized.email, /@deleted\.invalid$/);
      assert.equal(anonymized.isDeleted, true);
      assert.equal(anonymized.isActive, false);
      assert.equal(sessionsRevoked, true);
      assert.equal(tokensDeleted, true);
      assert.equal(notifsDeleted, true);
      assert.equal(actorNotifsScrubbed, true);
    } finally {
      User.findById = origFindById;
      User.findByIdAndUpdate = origFindByIdAndUpdate;
      mongoose.startSession = origStartSession;
      Session.updateMany = origSessionMany;
      AuthToken.deleteMany = origTokenDelete;
      Notification.deleteMany = origNotifDelete;
      Notification.updateMany = origNotifUpdateMany;
    }
  });
});
