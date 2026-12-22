import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { hashPassword, comparePassword } from '../src/utils/password.js';
import {
  generateRandomToken,
  hashToken,
  sanitizeUser,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/tokens.js';
import { loginSchema, registerSchema } from '../src/validators/auth.validators.js';
import { requireCsrf } from '../src/middleware/csrf.middleware.js';
import { requireAuth, requireRole } from '../src/middleware/auth.middleware.js';
import { Session } from '../src/models/Session.model.js';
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

  it('hashes refresh tokens deterministically and strips passwordHash from user', () => {
    const raw = generateRandomToken(16);
    assert.equal(hashToken(raw), hashToken(raw));
    assert.notEqual(hashToken(raw), raw);

    const safe = sanitizeUser({
      _id: 'abc',
      fullName: 'Akash',
      username: 'akash',
      email: 'a@b.com',
      role: 'user',
      passwordHash: 'SECRET_HASH',
    });
    assert.equal('passwordHash' in safe, false);
    assert.equal(safe.id, 'abc');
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
    assert.equal((await runMiddleware(requireCsrf, makeReq(undefined, token)))?.statusCode, 403);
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
