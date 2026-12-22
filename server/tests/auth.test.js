import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { hashPassword, comparePassword } from '../src/utils/password.js';
import {
  generateRandomToken,
  hashToken,
  sanitizePrivateUser,
  sanitizePublicUser,
  sanitizeUser,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/tokens.js';
import { loginSchema, registerSchema } from '../src/validators/auth.validators.js';
import { requireCsrf } from '../src/middleware/csrf.middleware.js';
import { requireAuth, requireRole } from '../src/middleware/auth.middleware.js';
import { errorHandler } from '../src/middleware/error.middleware.js';
import { AppError } from '../src/utils/AppError.js';
import { Session } from '../src/models/Session.model.js';
import { User } from '../src/models/User.model.js';
import { logoutUser, refreshUserSession } from '../src/services/auth.service.js';
import { env } from '../src/config/env.js';

function runMiddleware(mw, req) {
  return new Promise((resolve) => {
    mw(req, {}, (err) => resolve(err || null));
  });
}

describe('Password security utilities', () => {
  it('hashes and verifies passwords securely with bcryptjs', async () => {
    const plain = 'StrongPass123';
    const hash = await hashPassword(plain);
    assert.notEqual(hash, plain);
    assert.match(hash, /^\$2[aby]\$12\$/);
    assert.equal(await comparePassword(plain, hash), true);
    assert.equal(await comparePassword('WrongPass123', hash), false);
  });
});

describe('Auth Zod 4 validators', () => {
  it('normalizes valid registration input', () => {
    const res = registerSchema.safeParse({
      fullName: '  Akash Das  ',
      username: '  Akash_Dev  ',
      email: '  AKASH@Example.COM ',
      password: 'Password123',
    });
    assert.equal(res.success, true);
    assert.equal(res.data.fullName, 'Akash Das');
    assert.equal(res.data.username, 'akash_dev');
    assert.equal(res.data.email, 'akash@example.com');
  });

  it('rejects reserved usernames, weak passwords, and >72 byte passwords', () => {
    assert.equal(
      registerSchema.safeParse({
        fullName: 'Test User',
        username: 'admin',
        email: 'a@b.com',
        password: 'Password123',
      }).success,
      false
    );
    assert.equal(
      registerSchema.safeParse({
        fullName: 'Test User',
        username: 'valid_user',
        email: 'a@b.com',
        password: 'weak',
      }).success,
      false
    );
    assert.equal(
      registerSchema.safeParse({
        fullName: 'Test User',
        username: 'valid_user',
        email: 'a@b.com',
        password: 'A1a' + 'x'.repeat(75),
      }).success,
      false
    );
  });

  it('validates login credentials', () => {
    assert.equal(loginSchema.safeParse({ email: 'a@b.com', password: 'secret' }).success, true);
    assert.equal(loginSchema.safeParse({ email: 'not-email', password: 'secret' }).success, false);
    assert.equal(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success, false);
  });
});

describe('JWT tokens, hashing, and user sanitization', () => {
  it('signs and verifies access and refresh tokens and rejects cross-type usage', () => {
    const access = signAccessToken({ userId: 'u1', sessionId: 's1' });
    const accessPayload = verifyAccessToken(access);
    assert.equal(accessPayload.sub, 'u1');
    assert.equal(accessPayload.sid, 's1');
    assert.throws(() => verifyRefreshToken(access));

    const refresh = signRefreshToken({
      userId: 'u1',
      sessionId: 's1',
      familyId: 'f1',
      jti: 'j1',
    });
    const refreshPayload = verifyRefreshToken(refresh);
    assert.equal(refreshPayload.fam, 'f1');
    assert.throws(() => verifyAccessToken(refresh));
  });

  it('rejects expired access tokens', () => {
    const expired = jwt.sign(
      { sub: 'u1', sid: 's1', type: 'access' },
      env.auth.jwtSecret,
      { expiresIn: -10 }
    );
    assert.throws(() => verifyAccessToken(expired));
  });

  it('separates public and private user serializers and strips sensitive fields', () => {
    const raw = generateRandomToken(16);
    assert.equal(hashToken(raw), hashToken(raw));
    assert.notEqual(hashToken(raw), raw);

    const doc = {
      _id: 'abc',
      fullName: 'Akash',
      username: 'akash',
      email: 'a@b.com',
      pendingEmail: 'new@b.com',
      emailVerified: true,
      isActive: true,
      role: 'user',
      passwordHash: 'SECRET_HASH',
    };

    const pub = sanitizePublicUser(doc);
    assert.equal('passwordHash' in pub, false);
    assert.equal('email' in pub, false);
    assert.equal('pendingEmail' in pub, false);
    assert.equal('emailVerified' in pub, false);
    assert.equal('isActive' in pub, false);
    assert.equal(pub.username, 'akash');

    const priv = sanitizePrivateUser(doc);
    assert.equal('passwordHash' in priv, false);
    assert.equal(priv.email, 'a@b.com');
    assert.equal(priv.pendingEmail, 'new@b.com');
    assert.equal(sanitizeUser(doc).email, 'a@b.com');
  });
});

describe('CSRF, Auth, and RBAC middleware', () => {
  it('enforces double-submit CSRF cookie and header', async () => {
    const token = generateRandomToken(16);
    const makeReq = (cookieVal, headerVal) => ({
      cookies: cookieVal ? { [env.auth.csrfCookieName]: cookieVal } : {},
      get: (h) => (h.toLowerCase() === 'x-csrf-token' ? headerVal : undefined),
    });

    assert.equal(await runMiddleware(requireCsrf, makeReq(token, token)), null);
    assert.equal((await runMiddleware(requireCsrf, makeReq(token, 'wrong')))?.statusCode, 403);
    assert.equal((await runMiddleware(requireCsrf, makeReq(token, token + 'extra')))?.statusCode, 403);
    assert.equal((await runMiddleware(requireCsrf, makeReq(token, '')))?.statusCode, 403);
    assert.equal((await runMiddleware(requireCsrf, makeReq(token, { bad: true })))?.statusCode, 403);
    assert.equal((await runMiddleware(requireCsrf, makeReq(undefined, token)))?.statusCode, 403);
    assert.equal((await runMiddleware(requireCsrf, makeReq(token, undefined)))?.statusCode, 403);
  });

  it('rejects revoked session and deleted user in requireAuth', async () => {
    const validAccess = signAccessToken({ userId: 'u-del', sessionId: 's-rev' });
    const origFindOne = Session.findOne;
    const origFindById = User.findById;

    try {
      Session.findOne = () => ({ lean: async () => null });
      const revokedErr = await runMiddleware(requireAuth, {
        cookies: { [env.auth.accessCookieName]: validAccess },
      });
      assert.equal(revokedErr?.statusCode, 401);
      assert.equal(revokedErr?.code, 'SESSION_INVALID');

      Session.findOne = () => ({ lean: async () => ({ _id: 's-rev' }) });
      User.findById = async () => null;
      const deletedErr = await runMiddleware(requireAuth, {
        cookies: { [env.auth.accessCookieName]: validAccess },
      });
      assert.equal(deletedErr?.statusCode, 401);
      assert.equal(deletedErr?.code, 'ACCOUNT_NOT_FOUND');
    } finally {
      Session.findOne = origFindOne;
      User.findById = origFindById;
    }
  });

  it('rejects missing, invalid, and expired access tokens in requireAuth', async () => {
    const missingErr = await runMiddleware(requireAuth, { cookies: {} });
    assert.equal(missingErr?.statusCode, 401);
    assert.equal(missingErr?.code, 'AUTHENTICATION_REQUIRED');

    const invalidErr = await runMiddleware(requireAuth, {
      cookies: { [env.auth.accessCookieName]: 'not-a-jwt' },
    });
    assert.equal(invalidErr?.statusCode, 401);
    assert.equal(invalidErr?.code, 'INVALID_TOKEN');

    const expired = jwt.sign(
      { sub: 'u1', sid: 's1', type: 'access' },
      env.auth.jwtSecret,
      { expiresIn: -5 }
    );
    const expiredErr = await runMiddleware(requireAuth, {
      cookies: { [env.auth.accessCookieName]: expired },
    });
    assert.equal(expiredErr?.statusCode, 401);
    assert.equal(expiredErr?.code, 'TOKEN_EXPIRED');
  });

  it('enforces roles in requireRole', async () => {
    assert.equal((await runMiddleware(requireRole('admin'), {}))?.statusCode, 401);
    assert.equal(
      (await runMiddleware(requireRole('admin'), { user: { role: 'user' } }))?.statusCode,
      403
    );
    assert.equal(
      await runMiddleware(requireRole('admin', 'moderator'), { user: { role: 'moderator' } }),
      null
    );
  });
});

describe('Session model schema', () => {
  it('excludes refreshTokenHash by default and defines TTL index on expiresAt', () => {
    assert.equal(Session.schema.path('refreshTokenHash').options.select, false);
    const ttlIndex = Session.schema
      .indexes()
      .find(([fields, opts]) => fields.expiresAt === 1 && opts?.expireAfterSeconds === 0);
    assert.ok(ttlIndex, 'Expected TTL index on expiresAt with expireAfterSeconds: 0');
  });
});

describe('Refresh rotation, reuse detection, and logout revocation', () => {
  it('rotates refresh token atomically and revokes family on reuse or race conflict', async () => {
    const rawRefresh = signRefreshToken({
      userId: 'u-1',
      sessionId: 's-1',
      familyId: 'fam-1',
      jti: 'jti-1',
    });
    const currentHash = hashToken(rawRefresh);
    const fakeUser = { _id: 'u-1', fullName: 'Akash', username: 'akash', email: 'a@b.com', role: 'user' };

    const origFindById = Session.findById;
    const origFindOneAndUpdate = Session.findOneAndUpdate;
    const origUpdateMany = Session.updateMany;
    const origUserFindById = User.findById;

    try {
      // 1) Happy-path atomic rotation
      let familyRevoked = false;
      Session.findById = () => ({
        select: async () => ({
          _id: 's-1',
          user: 'u-1',
          familyId: 'fam-1',
          refreshTokenHash: currentHash,
          isRevoked: false,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      });
      User.findById = async () => fakeUser;
      Session.findOneAndUpdate = async (filter) => {
        assert.equal(filter.isRevoked, false);
        assert.equal(filter.refreshTokenHash, currentHash);
        assert.ok(filter.expiresAt?.$gt instanceof Date);
        return { _id: 's-1' };
      };
      Session.updateMany = async () => {
        familyRevoked = true;
      };

      const rotated = await refreshUserSession(rawRefresh);
      assert.notEqual(rotated.refreshToken, rawRefresh);
      assert.equal(familyRevoked, false);

      // 2) Reuse detection when stored hash mismatches
      Session.findById = () => ({
        select: async () => ({
          _id: 's-1',
          user: 'u-1',
          familyId: 'fam-1',
          refreshTokenHash: 'different-hash',
          isRevoked: false,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      });
      await assert.rejects(
        () => refreshUserSession(rawRefresh),
        (err) => err.statusCode === 401 && err.code === 'TOKEN_REUSE_DETECTED'
      );
      assert.equal(familyRevoked, true);

      // 3) Concurrent refresh conflict (findOneAndUpdate returns null)
      familyRevoked = false;
      Session.findById = () => ({
        select: async () => ({
          _id: 's-1',
          user: 'u-1',
          familyId: 'fam-1',
          refreshTokenHash: currentHash,
          isRevoked: false,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      });
      Session.findOneAndUpdate = async () => null;
      await assert.rejects(
        () => refreshUserSession(rawRefresh),
        (err) => err.statusCode === 401 && err.code === 'TOKEN_REUSE_DETECTED'
      );
      assert.equal(familyRevoked, true);
    } finally {
      Session.findById = origFindById;
      Session.findOneAndUpdate = origFindOneAndUpdate;
      Session.updateMany = origUpdateMany;
      User.findById = origUserFindById;
    }
  });

  it('revokes session using access token fallback when refresh cookie is missing on logout', async () => {
    const access = signAccessToken({ userId: 'u-1', sessionId: 's-logout' });
    const origUpdateOne = Session.updateOne;
    let capturedFilter = null;

    try {
      Session.updateOne = async (filter) => {
        capturedFilter = filter;
        return { modifiedCount: 1 };
      };
      await logoutUser(undefined, access);
      assert.equal(capturedFilter._id, 's-logout');
      assert.equal(capturedFilter.user, 'u-1');
      assert.equal(capturedFilter.isRevoked, false);
    } finally {
      Session.updateOne = origUpdateOne;
    }
  });
});

describe('Production error response security', () => {
  it('omits stack traces, internal messages, and validation details in production mode', () => {
    const origIsProd = env.isProduction;
    let capturedStatus = null;
    let capturedBody = null;
    const mockRes = {
      status(code) {
        capturedStatus = code;
        return this;
      },
      json(body) {
        capturedBody = body;
        return this;
      },
    };

    try {
      env.isProduction = true;
      errorHandler(new Error('Sensitive internal DB path /secret'), {}, mockRes, () => {});
      assert.equal(capturedStatus, 500);
      assert.equal(capturedBody.error.stack, undefined);
      assert.equal(capturedBody.error.message, 'An unexpected internal server error occurred.');

      errorHandler(
        new AppError('Request validation failed.', 400, 'VALIDATION_ERROR', [{ field: 'email' }]),
        {},
        mockRes,
        () => {}
      );
      assert.equal(capturedStatus, 400);
      assert.equal(capturedBody.error.stack, undefined);
      assert.equal(capturedBody.error.details, undefined);
    } finally {
      env.isProduction = origIsProd;
    }
  });
});
