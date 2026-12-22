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
- **Deferred (Subsequent Phase 5 Tasks):** Change email, change password, account deletion/deactivation.

---

## 4. Email Verification & Password Recovery (Phase 5 Task 2)

- **`User` fields:** `emailVerified` (`Boolean`, default `false`) and `emailVerifiedAt` (`Date`, default `null`).
- **`AuthToken` model:** Single-use hashed tokens (`tokenHash` `select: false`, unique, TTL `expireAfterSeconds: 0`) for `'email_verification'` (`24h` default) and `'password_reset'` (`30m` default). Issuing a new token invalidates prior unused tokens of the same type for that user.
- **Email Service (`email.service.js`):** Nodemailer SMTP transport configured via optional `SMTP_*` env vars. Returns `503 EMAIL_SERVICE_UNAVAILABLE` when unconfigured (never fakes success or logs raw tokens) and `502 EMAIL_DELIVERY_FAILED` on SMTP errors.
- **Verification Middleware (`requireVerifiedEmail`):** Reusable middleware returning `403 EMAIL_NOT_VERIFIED` for unverified users. Currently, all mounted `/api/v1/auth/*` endpoints intentionally remain accessible to unverified users so they can view status, verify email, resend verification, recover passwords, and sign out; `requireVerifiedEmail` will protect sensitive domain write routes in Phases 6–10.
- **Account-Enumeration Protection:** `POST /auth/resend-verification` and `POST /auth/forgot-password` return `503 EMAIL_SERVICE_UNAVAILABLE` uniformly before any DB lookup when SMTP is unconfigured, and return identical generic `200` `"request has been processed"` messages on unknown emails, SMTP delivery failures (logged as error code only), and successful dispatch.
- **Password Reset Security:** `POST /auth/reset-password` executes inside a MongoDB multi-document transaction (`mongoose.startSession()` → `withTransaction()`): atomically consumes the reset token, updates `User.passwordHash`, invalidates remaining reset tokens, and revokes **all** active `Session` records.
- **Frontend Pages:** `VerifyEmailPage` (`/verify-email`), `VerifyEmailChangePage` (`/verify-email-change`), `ForgotPasswordPage` (`/forgot-password`), `ResetPasswordPage` (`/reset-password`), "Forgot password?" link in `LoginPage`, unverified-email banner in `AppLayout`, and `AccountSecuritySection` inside `ProfilePage`.

---

## 5. Account Management & Lifecycle (Phase 5 Task 3)

- **Change Password (`POST /api/v1/auth/change-password`):** Requires `requireAuth` + `requireCsrf`; verifies current password, rejects password reuse (`400 PASSWORD_REUSE`), updates hash (bcrypt 12 rounds), revokes **all other** active sessions, and best-effort sends a change notice when SMTP is configured.
- **Change Email (`POST /api/v1/auth/change-email` & `POST /api/v1/auth/verify-email-change`):** Current email remains active until verified. Stores hashed single-use `'email_change'` token bound to `metadata.newEmail` and sets `User.pendingEmail`. Confirming inside a MongoDB transaction updates `email`, sets `emailVerified: true`, clears `pendingEmail`, handles duplicate-key `11000` (`409 EMAIL_TAKEN`), revokes **all** active sessions, and best-effort notifies the old address.
- **Deactivate Account (`POST /api/v1/auth/deactivate`):** Requires `requireAuth` + `requireCsrf` + current password. Transactionally sets `isActive: false`, `deactivatedAt`, revokes all sessions, and invalidates all tokens. `login`, `refresh`, and `requireAuth` reject inactive accounts. Existing community content is preserved.
- **Permanent Account Deletion (`DELETE /api/v1/auth/account`):** Requires `requireAuth` + `requireCsrf` + current password + literal `confirmation: "DELETE"`. Transactionally **anonymizes PII** (`fullName: "Deleted User"`, `username: "deleted_<suffix>"`, `email: "deleted_<id>@deleted.invalid"`, unusable random `passwordHash`, cleared profile fields, `isDeleted: true`, `isActive: false`), revokes all sessions, deletes user `AuthToken`s and recipient `Notification`s, scrubs `Notification` records where `actor` is the deleted user (`actor: null`), and **retains** discussions/comments/communities/messages anonymized to preserve data integrity.
- **Public vs. Private User Serializers (`server/src/utils/tokens.js`):**
  - `sanitizePublicUser`: returns only `{ id, fullName, username, role, headline, bio, avatarUrl, isOnline, lastSeenAt, createdAt }` (excludes `email`, `pendingEmail`, `emailVerified`, `emailVerifiedAt`, `isActive`, `passwordHash`). Required for all future author/member/peer population endpoints.
  - `sanitizePrivateUser` (aliased as `sanitizeUser`): extends public fields with `email`, `emailVerified`, `emailVerifiedAt`, `pendingEmail`, `isActive`, and `updatedAt` strictly for authenticated self-account responses.
- **Single-Use Verification Deduplication (Frontend):**
  - `client/src/utils/verificationGuard.js` (`runSingleUseVerification`) deduplicates `POST /api/v1/auth/verify-email-change` and `POST /api/v1/auth/verify-email` calls per unique token key during the current page session.
  - Prevents React `StrictMode` double-effects and remounts from firing a second request that consumes/fails the single-use token and discards the first request's success response.
  - `VerifyEmailChangePage.jsx` clears local auth state (`clearSession()`) once upon confirmed success and renders an unambiguous `role="status"` success state or `role="alert"` error state for genuinely invalid, expired, or previously consumed tokens.
- **Discussion Endpoint Authorization (Phase 6 Task 1):**
  - All `/api/v1/discussions` routes require an authenticated session (`requireAuth`).
  - Write operations (`POST /`, `PATCH /:id`, `DELETE /:id`) require both `requireCsrf` and `requireVerifiedEmail`.
  - Editing and soft-deleting a discussion require either matching ownership (`discussion.author === req.user.id`) or an elevated role (`moderator` or `admin`).
  - Author data in discussion responses uses `sanitizePublicUser` (never exposes `email`, `pendingEmail`, or `passwordHash`).
- **Comment & Reply Endpoint Authorization (Phase 7 Task 1):**
  - Mounted under `/api/v1/discussions/:discussionId/comments`, inheriting router-level `requireAuth`.
  - Comment and reply creation (`POST /`, `POST /:commentId/replies`) enforce both `requireCsrf` and `requireVerifiedEmail`.
  - Author identity is derived strictly from `req.user.id`, never from request payloads.
  - Parent comment validation prevents cross-discussion references (`400 INVALID_PARENT_COMMENT`) and replies to soft-deleted comments (`404 COMMENT_NOT_FOUND`).
  - Comment and reply **editing** (`PATCH /:commentId`) is strictly **author-only** (even moderators/admins cannot rewrite another user's comment text).
  - Comment and reply **deletion** (`DELETE /:commentId`) allows the original author OR `moderator`/`admin` roles, reinforced atomically in `findOneAndUpdate`. Both endpoints require `requireAuth`, `requireCsrf`, and `requireVerifiedEmail`.
- **Socket.IO Authentication & Conversation Authorization (Phase 8 Task 1):**
  - `server/src/sockets/auth.middleware.js` authenticates handshakes strictly via the `HttpOnly` `access_token` cookie (query-string tokens are ignored/rejected), validating active `Session` and active/non-deleted `User`.
  - Authenticated identity is bound server-side to `socket.data.user`; client-supplied sender/recipient IDs are never trusted.
  - All conversation REST and Socket.IO operations validate canonical sorted `conversationKey` participation (`403 FORBIDDEN` for non-participants); delivery/read receipts restrict updates strictly to the intended `recipient`.
  - Member discovery (`GET /api/v1/users`) requires `requireAuth`, excludes self/deleted/inactive accounts, searches only `fullName`/`username` (escaped regex), and returns strictly `sanitizePublicUser` fields.
  - Initiating a conversation (`POST /api/v1/conversations`) requires `requireAuth` + `requireCsrf` + `requireVerifiedEmail`, rejects self-conversations (`400`), and verifies the target user is active and non-deleted (`404`).
  - **Chat Write Permissions (Phase 8 Enhancements):** Unverified users retain read access to `/chat`, conversation lists, message history, and member discovery (`GET /api/v1/users`), but cannot initiate conversations or send, edit, or delete messages. Message `PATCH`/`DELETE` REST routes enforce `requireAuth`, `requireCsrf`, and `requireVerifiedEmail`. Socket.IO handlers (`message:send`, `message:edit`, `message:delete`) call `assertVerifiedActiveUser(userId)` to query live `User.isActive`, `User.isDeleted`, and `User.emailVerified` in MongoDB at operation time so newly verified users gain access immediately without logout/restart. Editing and soft deletion are strictly sender-only (`403 FORBIDDEN`).
