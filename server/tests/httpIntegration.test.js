import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import app from '../app.js';
import { env } from '../src/config/env.js';
import { createRateLimiter } from '../src/middleware/rateLimit.middleware.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

function startServer(expressApp) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(expressApp);
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${address.port}`,
      });
    });
  });
}

function closeServer(server) {
  return new Promise((resolve) => {
    if (!server) {
      resolve();
      return;
    }
    server.close(() => resolve());
  });
}

describe('Express HTTP integration tests', () => {
  let server;
  let baseUrl;

  before(async () => {
    const started = await startServer(app);
    server = started.server;
    baseUrl = started.baseUrl;
  });

  after(async () => {
    await closeServer(server);
  });

  describe('A. Health endpoints', () => {
    it('serves /api/health and /api/v1/health with standard success envelopes', async () => {
      for (const path of ['/api/health', '/api/v1/health']) {
        const res = await fetch(`${baseUrl}${path}`);
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.success, true);
        assert.equal(body.data.status, 'ok');
        assert.equal(typeof body.data.uptimeSeconds, 'number');
        assert.ok(body.data.timestamp);
      }
    });

    it('returns 503 DATABASE_NOT_READY on /api/v1/health/ready when database is disconnected', async () => {
      const res = await fetch(`${baseUrl}/api/v1/health/ready`);
      assert.equal(res.status, 503);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.equal(body.error.code, 'DATABASE_NOT_READY');
      assert.equal(body.data.database.isConnected, false);
    });
  });

  describe('B. Security headers (Helmet)', () => {
    it('sets Helmet headers and removes x-powered-by', async () => {
      const res = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
      assert.ok(res.headers.get('content-security-policy'));
      assert.equal(res.headers.get('x-powered-by'), null);
    });
  });

  describe('C. CORS headers', () => {
    it('reflects the trusted frontend origin with credentials enabled', async () => {
      const res = await fetch(`${baseUrl}/api/v1/health`, {
        headers: { Origin: env.clientUrl },
      });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('access-control-allow-origin'), env.clientUrl);
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
    });

    it('does not reflect an untrusted origin in access-control-allow-origin', async () => {
      const untrustedOrigin = 'https://untrusted.example';
      const res = await fetch(`${baseUrl}/api/v1/health`, {
        headers: { Origin: untrustedOrigin },
      });
      // Note: browsers enforce CORS blocking based on this absent/mismatched header.
      assert.notEqual(res.headers.get('access-control-allow-origin'), untrustedOrigin);
    });
  });

  describe('D. JSON parsing and centralized error handling', () => {
    it('returns 400 INVALID_JSON for malformed JSON bodies', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{ invalid json',
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.equal(body.error.code, 'INVALID_JSON');
    });

    it('returns 413 PAYLOAD_TOO_LARGE for oversized JSON payloads', async () => {
      const largeBody = JSON.stringify({ data: 'x'.repeat(120 * 1024) });
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: largeBody,
      });
      assert.equal(res.status, 413);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE');
    });

    it('returns 404 ROUTE_NOT_FOUND for unknown API routes', async () => {
      const res = await fetch(`${baseUrl}/api/v1/does-not-exist`);
      assert.equal(res.status, 404);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.equal(body.error.code, 'ROUTE_NOT_FOUND');
    });

    it('hides stack traces and internal error messages in production mode', async () => {
      const testApp = express();
      testApp.get('/boom', () => {
        throw new Error('Sensitive internal DB path /private/secret');
      });
      testApp.use(errorHandler);

      const started = await startServer(testApp);
      const origIsProduction = env.isProduction;
      const origConsoleError = console.error;
      try {
        env.isProduction = true;
        console.error = () => {};
        const res = await fetch(`${started.baseUrl}/boom`);
        assert.equal(res.status, 500);
        const body = await res.json();
        assert.equal(body.success, false);
        assert.equal(body.error.code, 'INTERNAL_SERVER_ERROR');
        assert.equal(body.error.message, 'An unexpected internal server error occurred.');
        assert.equal(body.error.stack, undefined);
      } finally {
        env.isProduction = origIsProduction;
        console.error = origConsoleError;
        await closeServer(started.server);
      }
    });
  });

  describe('E. Authentication and CSRF middleware on mounted routes', () => {
    it('rejects unauthenticated requests to protected API routes with 401', async () => {
      const protectedPaths = [
        '/api/v1/auth/me',
        '/api/v1/discussions',
        '/api/v1/dashboard',
        '/api/v1/conversations',
        '/api/v1/users',
        '/api/v1/notifications',
      ];
      for (const path of protectedPaths) {
        const res = await fetch(`${baseUrl}${path}`);
        assert.equal(res.status, 401, `Expected 401 for ${path}, got ${res.status}`);
        const body = await res.json();
        assert.equal(body.success, false);
      }
    });

    it('rejects missing or mismatched CSRF tokens on CSRF-protected auth routes', async () => {
      const missingRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
      });
      assert.equal(missingRes.status, 403);
      const missingBody = await missingRes.json();
      assert.equal(missingBody.error.code, 'INVALID_CSRF_TOKEN');

      const mismatchRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: `${env.auth.csrfCookieName}=token-a`,
          'X-CSRF-Token': 'token-b',
        },
      });
      assert.equal(mismatchRes.status, 403);
      const mismatchBody = await mismatchRes.json();
      assert.equal(mismatchBody.error.code, 'INVALID_CSRF_TOKEN');
    });
  });

  describe('F. Rate limiting headers and 429 enforcement', () => {
    it('emits draft-7 RateLimit headers on mounted /api/v1 routes', async () => {
      const res = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(res.status, 200);
      assert.ok(res.headers.get('ratelimit'), 'Expected draft-7 RateLimit header');
    });

    it('returns 429 with API and auth error envelopes when isolated limiters are exceeded', async () => {
      const limiterApp = express();
      limiterApp.use(
        '/api-limited',
        createRateLimiter({
          windowMs: 60_000,
          max: 2,
          code: 'API_RATE_LIMIT_EXCEEDED',
          message: 'Too many API requests from this IP, please try again later.',
        }),
        (_req, res) => res.json({ success: true })
      );
      limiterApp.use(
        '/auth-limited',
        createRateLimiter({
          windowMs: 60_000,
          max: 1,
          code: 'AUTH_RATE_LIMIT_EXCEEDED',
          message: 'Too many authentication attempts from this IP, please try again later.',
        }),
        (_req, res) => res.json({ success: true })
      );

      const started = await startServer(limiterApp);
      try {
        assert.equal((await fetch(`${started.baseUrl}/api-limited`)).status, 200);
        assert.equal((await fetch(`${started.baseUrl}/api-limited`)).status, 200);
        const api429 = await fetch(`${started.baseUrl}/api-limited`);
        assert.equal(api429.status, 429);
        assert.equal((await api429.json()).error.code, 'API_RATE_LIMIT_EXCEEDED');

        assert.equal((await fetch(`${started.baseUrl}/auth-limited`)).status, 200);
        const auth429 = await fetch(`${started.baseUrl}/auth-limited`);
        assert.equal(auth429.status, 429);
        assert.equal((await auth429.json()).error.code, 'AUTH_RATE_LIMIT_EXCEEDED');
      } finally {
        await closeServer(started.server);
      }
    });
  });
});
