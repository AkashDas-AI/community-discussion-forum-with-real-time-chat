# Authentication and Authorization

> **Document Status:** Active (Phase 5 — Task 1: Authentication Foundation Implemented)
> **Last Updated:** 2026-12-22

---

## 1. Authentication Mechanism

- **Password Hashing:** `bcryptjs` with **12 salt rounds** (`server/src/utils/password.js`). Passwords require 8–72 chars/bytes with uppercase, lowercase, and a number; never truncated silently; `User.passwordHash` uses `select: false`.
- **Token Strategy:** Short-lived JWT access token (`15m` default) + longer-lived JWT refresh token (`7d` default), signed with `JWT_SECRET` (48 random bytes generated locally in gitignored `server/.env`). JWT claims contain only `sub`, `sid`, `type` (plus `fam`, `jti` on refresh).
- **Cookie Transport:** HttpOnly cookies (`access_token`, `refresh_token`) with `SameSite=lax`, `path=/`, and `Secure` defaulting to `true` in `production`. No tokens are stored in `localStorage` or `sessionStorage`.
- **CSRF Protection:** Double-submit cookie strategy (`csrf_token` readable cookie paired with `X-CSRF-Token` request header compared via `crypto.timingSafeEqual` in `csrf.middleware.js`). Protects `POST /refresh`, `POST /logout`, and `POST /logout-all`.
- **Session Persistence:** MongoDB `Session` model (`server/src/models/Session.model.js`) stores SHA-256 hashed refresh tokens only (`refreshTokenHash`, `select: false`), `familyId`, `isRevoked`, `revokedAt`, `lastUsedAt`, and TTL-indexed `expiresAt`.

---

## 2. Authentication Flows

- **Registration (`POST /api/v1/auth/register`):** Validates & normalizes `fullName`, `username` (checks `RESERVED_USERNAMES`), `email`, and `password`; enforces uniqueness (`409`); hashes with bcrypt (12 rounds); returns safe user (`201`).
- **Login (`POST /api/v1/auth/login`):** Uses generic `401 INVALID_CREDENTIALS`, creates persistent `Session`, sets HttpOnly access/refresh cookies + CSRF cookie.
- **Refresh (`POST /api/v1/auth/refresh`):** Verifies refresh JWT + CSRF, rotates atomically via `findOneAndUpdate`, detects reuse of revoked/mismatched tokens and revokes entire `familyId` (`401 TOKEN_REUSE_DETECTED`).
- **Logout (`POST /api/v1/auth/logout`):** Revokes current session and clears cookies.
- **Logout All (`POST /api/v1/auth/logout-all`):** Requires auth + CSRF; revokes all active sessions for the user and clears cookies.
- **Current User (`GET /api/v1/auth/me`):** Requires valid access token & active non-revoked session; returns sanitized user.

---

## 3. Authorization & Frontend Integration

- **Middleware:** `requireAuth` (verifies access token, active session, and existing user) and `requireRole(...allowedRoles)` (RBAC guard).
- **Frontend:** Centralized Axios client (`client/src/services/api.js`) with `withCredentials: true`, automatic `X-CSRF-Token` attachment, and single-flight `401` refresh queue; `AuthContext.jsx` with session restore and `BroadcastChannel` cross-tab logout sync; `ProtectedRoute` and `GuestRoute` guards wrapping `AppRoutes.jsx`.
- **Deferred (Subsequent Phase 5 Tasks):** Email verification, forgot/reset password, change email/password, account deletion/deactivation.
