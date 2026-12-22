# API Endpoints

> **Document Status:** Active (Phase 9 — Dashboard Summary Endpoint Added)
> **Last Updated:** 2026-12-22

---

## 1. API Conventions

- **Base Path:** `/api/v1` (with backward-compatible `/api/health` alias)
- **Content-Type:** `application/json` (request body limit configured via `JSON_BODY_LIMIT`, default `100kb`)
- **Standard Success Envelope:** `{ "success": true, "data": ... }` (via `sendSuccess`)
- **Authentication Header / Cookie:** *Reserved for Phase 5*
- **Standard Error Format:** `{ "success": false, "error": { "code": "...", "message": "...", "details?": [...], "stack?": "..." } }` (`details` on `VALIDATION_ERROR` and `stack` are omitted in `production`)

---

## 2. Endpoint Registry

### 2.1 Health & System Routes
| Method | Path | Handler | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | `health.controller.js` (`getHealth`) | Returns server status, environment, uptimeSeconds, and timestamp | Implemented |
| `GET` | `/api/health` | `health.controller.js` (`getHealth`) | Backward-compatible alias for `/api/v1/health` | Implemented |

### 2.2 Authentication & User Routes
| Method | Path | Middleware | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | `authRateLimiter`, `validate(registerSchema)` | Register new user account | Implemented |
| `POST` | `/api/v1/auth/login` | `authRateLimiter`, `validate(loginSchema)` | Authenticate user and set auth + CSRF cookies | Implemented |
| `POST` | `/api/v1/auth/refresh` | `authRateLimiter`, `requireCsrf` | Rotate refresh token & reissue cookies (reuse detection) | Implemented |
| `POST` | `/api/v1/auth/logout` | `requireCsrf` | Revoke current session and clear cookies | Implemented |
| `POST` | `/api/v1/auth/logout-all` | `requireAuth`, `requireCsrf` | Revoke all active sessions for current user | Implemented |
| `GET` | `/api/v1/auth/me` | `requireAuth` | Return sanitized authenticated user | Implemented |
| `POST` | `/api/v1/auth/verify-email` | `authRateLimiter`, `validate(verifyEmailSchema)` | Verify email via single-use token | Implemented |
| `POST` | `/api/v1/auth/resend-verification` | `authRateLimiter`, `validate(resendVerificationSchema)` | Resend verification link (generic response; `503` if SMTP unset) | Implemented |
| `GET` | `/api/v1/auth/verification-status` | `requireAuth` | Return `emailVerified` and `emailVerifiedAt` | Implemented |
| `POST` | `/api/v1/auth/forgot-password` | `authRateLimiter`, `validate(forgotPasswordSchema)` | Request single-use reset link (generic response; `503` if SMTP unset) | Implemented |
| `POST` | `/api/v1/auth/reset-password` | `authRateLimiter`, `validate(resetPasswordSchema)` | Atomically reset password & revoke all active sessions | Implemented |
| `POST` | `/api/v1/auth/change-password` | `requireAuth`, `requireCsrf`, `authRateLimiter`, `validate(changePasswordSchema)` | Update password & revoke other active sessions | Implemented |
| `POST` | `/api/v1/auth/change-email` | `requireAuth`, `requireCsrf`, `authRateLimiter`, `validate(changeEmailSchema)` | Request verified email change (sets `pendingEmail`) | Implemented |
| `POST` | `/api/v1/auth/verify-email-change` | `authRateLimiter`, `validate(verifyEmailSchema)` | Confirm email change transactionally & revoke sessions | Implemented |
| `POST` | `/api/v1/auth/deactivate` | `requireAuth`, `requireCsrf`, `authRateLimiter`, `validate(deactivateAccountSchema)` | Deactivate account, revoke sessions & invalidate tokens | Implemented |
| `DELETE` | `/api/v1/auth/account` | `requireAuth`, `requireCsrf`, `authRateLimiter`, `validate(deleteAccountSchema)` | Permanently anonymize PII, revoke sessions & delete tokens | Implemented |

### 2.3 Discussion Routes
| Method | Path | Middleware | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/discussions` | `requireAuth`, `validate(listDiscussionsQuerySchema)` | List discussions with pagination, keyword search (`q`), filters (`community`, `category`, `author`, `tag`), and sorting (`newest`, `oldest`, `popular`, `most_commented`) | Implemented (Phase 6 Task 1) |
| `GET` | `/api/v1/discussions/:id` | `requireAuth`, `validate(discussionIdParamSchema)` | Retrieve a single non-deleted discussion by MongoDB ObjectId | Implemented (Phase 6 Task 1) |
| `POST` | `/api/v1/discussions` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(createDiscussionSchema)` | Create a new discussion (verifies optional community reference) | Implemented (Phase 6 Task 1) |
| `PATCH` | `/api/v1/discussions/:id` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(discussionIdParamSchema, updateDiscussionSchema)` | Update a discussion (author, moderator, or admin only; sets `editedAt`) | Implemented (Phase 6 Task 1) |
| `DELETE` | `/api/v1/discussions/:id` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(discussionIdParamSchema)` | Soft-delete a discussion (`isDeleted: true`; author, moderator, or admin only) | Implemented (Phase 6 Task 1) |

### 2.4 Comment & Reply Routes
| Method | Path | Middleware | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/discussions/:discussionId/comments` | `requireAuth`, `validate(discussionIdParamSchema, listCommentsQuerySchema)` | Retrieve paginated top-level comments (`oldest`/`newest`, default `20`, max `50`) with chronologically sorted 1-level replies; excludes soft-deleted comments | Implemented (Phase 7 Task 1) |
| `POST` | `/api/v1/discussions/:discussionId/comments` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(discussionIdParamSchema, createCommentSchema)` | Create a top-level comment on an active discussion; increments `Discussion.commentCount` atomically | Implemented (Phase 7 Task 1) |
| `POST` | `/api/v1/discussions/:discussionId/comments/:commentId/replies` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(discussionCommentParamSchema, createCommentSchema)` | Create a 1-level reply to an active top-level comment belonging to the same discussion | Implemented (Phase 7 Task 1) |
| `PATCH` | `/api/v1/discussions/:discussionId/comments/:commentId` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(discussionCommentParamSchema, createCommentSchema)` | Edit a comment or reply (author-only; sets `editedAt`; atomic `isDeleted: false` guard; does not change `commentCount`) | Implemented (Phase 7 Task 3) |
| `DELETE` | `/api/v1/discussions/:discussionId/comments/:commentId` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(discussionCommentParamSchema)` | Soft-delete a comment or reply (author, moderator, or admin; decrements `Discussion.commentCount` atomically once; preserves active replies) | Implemented (Phase 7 Task 3) |

### 2.5 Conversation & Message Routes
| Method | Path | Middleware | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users` | `requireAuth`, `validate(listUsersQuerySchema)` | Paginated member discovery (`page`, `limit` `1–30`, escaped regex search `q` over `fullName`/`username`); excludes self/deleted/inactive; returns public fields only + live `isOnline` | Implemented (Phase 8 Task 3) |
| `GET` | `/api/v1/conversations` | `requireAuth` | List 1:1 conversations accessible to the authenticated user with peer public profile, online status, last message, and unread count | Implemented (Phase 8 Task 1) |
| `POST` | `/api/v1/conversations` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(initiateConversationSchema)` | Initiate or retrieve an existing canonical 1:1 conversation with an active recipient (rejects self-conversations) | Implemented (Phase 8 Task 3 / Enhanced) |
| `GET` | `/api/v1/conversations/:conversationKey` | `requireAuth`, `validate(conversationKeyParamSchema)` | Retrieve metadata for an authorized 1:1 conversation | Implemented (Phase 8 Task 1) |
| `GET` | `/api/v1/conversations/:conversationKey/messages` | `requireAuth`, `validate(conversationKeyParamSchema, listMessagesQuerySchema)` | Retrieve paginated message history (`page`, `limit` `1–50` default `30`) in chronological order (`createdAt: 1, _id: 1`); soft-deleted messages return redacted placeholder | Implemented (Phase 8 Task 1 / Enhanced) |
| `PATCH` | `/api/v1/conversations/:conversationKey/messages/:messageId` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(conversationMessageParamSchema, editMessageBodySchema)` | Edit sender's own non-deleted message (`1–4000` trimmed chars); preserves `createdAt`, sets `editedAt`, broadcasts `message:updated` | Implemented (Phase 8 Enhancements) |
| `DELETE` | `/api/v1/conversations/:conversationKey/messages/:messageId` | `requireAuth`, `requireCsrf`, `requireVerifiedEmail`, `validate(conversationMessageParamSchema)` | Soft-delete sender's own message (`isDeleted: true`, `deletedAt`, overwrites `content` with `'This message was deleted'`); broadcasts `message:deleted` | Implemented (Phase 8 Enhancements) |

### 2.6 Dashboard Route
| Method | Path | Middleware | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard` | `requireAuth` | Return scoped user/community stats (`totalDiscussions`, `userDiscussions`, `totalComments`, `userComments`, `activeMembers`, `unreadMessages`, `conversationCount`), `recentDiscussions` (max 5), `topDiscussions` (max 3), `recentActivity` (max 5 active-thread comments), and `recentConversations` (max 3, redacted previews) | Implemented (Phase 9) |

### 2.7 Notification Routes
| Method | Path | Middleware | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | `requireAuth`, `validate(listNotificationsQuerySchema)` | Paginated notifications (`page=1`, `limit=15` max `50`, `unreadOnly=false`) scoped to `req.user.id`, with sanitized `actor` and `meta.unreadCount` | Implemented (Phase 10 Task 2) |
| `GET` | `/api/v1/notifications/unread-count` | `requireAuth` | Return `{ unreadCount }` for the authenticated recipient | Implemented (Phase 10 Task 2) |
| `PATCH` | `/api/v1/notifications/:id/read` | `requireAuth`, `requireCsrf`, `validate(notificationIdParamSchema)` | Atomically mark one owned notification as read (idempotent; `404` for missing/non-owned); emits `notification:read` | Implemented (Phase 10 Task 2) |
| `PATCH` | `/api/v1/notifications/read-all` | `requireAuth`, `requireCsrf` | Mark all unread owned notifications as read; emits `notification:all_read` | Implemented (Phase 10 Task 2) |
