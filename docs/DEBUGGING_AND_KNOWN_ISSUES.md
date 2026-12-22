# Debugging and Known Issues

> **Document Status:** Active (Phase 10 Closure Review Complete — Manual Verification Pending)
> **Last Updated:** 2026-12-23

---

## 1. Active Known Issues & Manual Setup Notes

| ID | Area | Severity | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| P1-01 | Backend Dependencies | Resolved | Previously unresolved `mongoose@8.24.15` / `mongodb@6.20.0` critical vulnerabilities and `zod@3.25.76` high vulnerability are now resolved (`zod@4.6.7`, `mongoose@9.13.6`, `mongodb@7.9.1`). `npm audit` reports `0 vulnerabilities` in both `client/` and `server/`. | Resolved |
| P5-01 | Auth & Account Features | Resolved | Email verification, password recovery, email/password change, account deactivation, permanent deletion, and `isActive`/`isDeleted` enforcement in `requireAuth` were completed in Phase 5 Tasks 2–4. | Resolved |
| P6-01 | Cross-Account Browser Verification | Info | Manual cross-account edit/delete authorization testing in the browser was not performed because only one verified account is currently available. Covered by isolated automated tests (`14/14` backend, `5/5` frontend). | Limitation |
| P7-01 | Comment Count Atomicity | Info | Soft-deleting a comment (`Comment.findOneAndUpdate`) and decrementing `Discussion.commentCount` (`Discussion.updateOne`) are two separate database operations rather than a single transaction. If the second write failed transiently, `commentCount` could drift by 1 until reconciled; wrapping both in a Mongoose transaction is a straightforward future mitigation if needed. | Limitation |
| P8-01 | New Conversation Discovery | Resolved | Implemented authenticated member discovery (`GET /api/v1/users`), canonical 1:1 conversation initiation (`POST /api/v1/conversations`), and `NewConversationModal` in `ChatPage`. | Resolved |
| P8-02 | Presence Horizontal Scaling | Info | In-memory presence tracking (`server/src/sockets/presence.js`) supports a single Node.js instance only. Multi-instance horizontal scaling requires a shared adapter/store (e.g., Redis Pub/Sub / `@socket.io/redis-adapter`). | Limitation |
| P8-03 | Frontend Component DOM Tests | Info | Automated frontend tests use Node's built-in `node:test` runner for pure utilities and socket lifecycle logic; React component DOM-rendering tests are not installed. | Limitation |
| P8-04 | Multi-Tab Sender Preview Sync | Info | `message:edit` and `message:delete` broadcast to `conversation:<key>` and `user:<recipientId>`. A sender's own second browser tab that is open to `/chat` without joining that conversation room may not receive live preview updates until refresh. | Limitation |
| P8-05 | Deleted Unread Count | Info | Soft-deleted messages retain `readAt: null`, so `listConversations` and `getConversationMetadata` still include an unread deleted message in `unreadCount` until the recipient opens the thread. (Dashboard `stats.unreadMessages` excludes `isDeleted: true`.) | Limitation |
| P9-01 | Communities Pending | Info | `CommunitiesPage` and `CommunityDetailPage` remain mock-data previews. (`Topbar` notification bell is now live as of Phase 10 Task 3.) | Expected |
| P10-01 | Main Bundle Size >500 kB Note | Info | Moving the shared `socket.io-client` lifecycle into `AppLayout` (`NotificationProvider`) moved `socket.io-client` into the main `index` chunk (`502.49 kB`, `153.73 kB` gzip) while shrinking `ChatPage` to `24.56 kB`. Optimization via manual Rollup chunks can be considered in Phase 11/12 if desired. | Limitation |
| P9-02 | Dashboard Activity Window & Unread Nuance | Info | `dashboard.service.js` inspects the latest 10 active comments to produce up to 5 `recentActivity` items whose parent discussion is active; if 6+ of the newest 10 belonged to deleted discussions, fewer than 5 items would render. Also, `stats.unreadMessages` excludes `isDeleted: true`, whereas reused `listConversations` per-conversation `unreadCount` retains `P8-05`. | Limitation |
| P1-02 | Environment & Remote | Info | Local `server/.env` is gitignored and configured with the live MongoDB Atlas URI and a 48-byte random hex `JWT_SECRET`. No root `.env.example` exists. No Git remote configured yet. | Expected |

---

## 2. Debugging & Resolution Log

- **2026-12-23 (Phase 10 Task 4 Closure Review — React `StrictMode` Nested State Updater):**
  - `handleNewNotification` and `handleNotificationRead` in `client/src/context/NotificationContext.jsx` previously invoked `setUnreadCount(...)` inside `setNotifications((prev) => ...)` updater functions, which can double-fire in React `StrictMode` dev mode.
  - Fixed by tracking `notificationsRef` and invoking `setNotifications` and `setUnreadCount` as pure sibling updates.
- **2026-12-22 (Phase 8 Bug Fix — Legacy Messages Rejected During Editing):**
  - During manual verification, editing a visibly undeleted message created before `isDeleted` was added to `Message.model.js` returned `"Deleted messages cannot be edited."`.
  - **Root cause:** `editMessage` (and `deleteMessage`) in `server/src/services/chat.service.js` used `isDeleted: false` in the atomic `Message.findOneAndUpdate` filter. In MongoDB, `{ isDeleted: false }` does not match legacy documents where the `isDeleted` field is missing, so `findOneAndUpdate` returned `null` and triggered the `MESSAGE_DELETED` / `MESSAGE_ALREADY_DELETED` error path.
  - **Fix:** Updated both atomic `findOneAndUpdate` filters to `isDeleted: { $ne: true }`, which matches both `isDeleted: false` and missing/legacy `isDeleted` fields while still strictly rejecting `isDeleted: true` and preserving sender ownership, conversation membership, and `createdAt`.
- **2026-12-18 (Phase 1 Verification):** Initial `Start-Process -FilePath "npm"` failed on Windows PowerShell because `npm` resolves to `npm.cmd`; resolved by invoking `node node_modules/vite/bin/vite.js` directly for the automated dev server startup probe.
- **2026-12-18 (Phase 1 Corrective Review — Backend Audit):** `npm --prefix server audit fix` resolved 2 moderate devDependency vulnerabilities by updating `nodemon` (`3.1.14 -> 3.1.11`) and `minimatch` (`10.2.6 -> 3.1.5`).
- **2026-12-22 (Phase 6 Task 3 Refinement — Atomic Updates & Detail Route Reset):**
  - Hardened `updateDiscussion` and `deleteDiscussion` in `server/src/services/discussion.service.js` to use atomic `findOneAndUpdate({ _id, isDeleted: false, ... })` with `runValidators: true` after ownership lookup, preventing concurrent update-after-delete and double-delete race conditions while preserving `403 FORBIDDEN` vs `404 DISCUSSION_NOT_FOUND` semantics.
  - Updated `client/src/pages/discussions/DiscussionDetailPage.jsx` to reset edit/delete modals, errors, and success notice when navigating between `/discussions/:id` routes, and to avoid closing the edit modal or showing a success notice if the server returns an empty update payload.
- **2026-12-22 (Phase 5 Email Verification UI Fix — Contradictory Email-Change Error under React `StrictMode`):**
  - After clicking a valid email-change confirmation link, the backend updated `user.email` and revoked sessions, yet the UI showed `"Email change link is invalid or has expired."`.
  - **Root cause:** `client/src/main.jsx` wraps `<App />` in `<StrictMode>`. In development, `VerifyEmailChangePage.jsx`'s `useEffect` fired `POST /api/v1/auth/verify-email-change` twice with the same single-use token. Request #1 succeeded on the backend, but its UI update was discarded because cleanup set `active = false`. Request #2 hit the backend with the now-consumed token, failed with `400 INVALID_EMAIL_CHANGE_TOKEN`, and updated the mounted UI with the error message. The same pattern existed in `VerifyEmailPage.jsx`.
  - **Fix:** Added `client/src/utils/verificationGuard.js` (`runSingleUseVerification`) to share a single Promise per unique token key across `StrictMode` double-effects and remounts. Updated both `VerifyEmailChangePage.jsx` and `VerifyEmailPage.jsx` to use it and stabilized context callback refs (`clearSessionRef`, `refreshUserRef`) with `handledSuccessRef`.
- **2026-12-22 (Phase 5 Post-Verification Fix — Unauthenticated `/auth/refresh` 403):**
  - On `/register` and `/login`, `AuthContext` called `GET /api/v1/auth/me` unconditionally (twice in React `StrictMode`), receiving `401` with no cookies present. Axios's response interceptor then triggered `POST /api/v1/auth/refresh` without a `csrf_token` cookie or `X-CSRF-Token` header, which `requireCsrf` properly rejected with `403 INVALID_CSRF_TOKEN`.
  - Fixed by adding `hasCsrfSessionCookie()` and `shouldAttemptRefresh()` in `client/src/services/api.js` (skipping refresh when no CSRF cookie exists) and skipping initial `getMeRequest()` in `AuthContext.jsx` when no session CSRF cookie is present.
- **2026-12-22 (Phase 4 Live Atlas Setup):**
  - `dotenv.config()` previously resolved relative to `process.cwd()`, missing `server/.env` when started from repo root; fixed in `server/src/config/env.js` to resolve `path.resolve(__dirname, '../../.env')`.
  - Node.js c-ares SRV lookup failed with `querySrv ECONNREFUSED`; added a targeted `dns.setServers(['1.1.1.1', '8.8.8.8'])` fallback on `querySrv ECONNREFUSED` in `server/src/config/database.js`.
  - Removed accidental trailing template text after `w=majority` in local gitignored `server/.env` that caused `MongoWriteConcernError` on `createCollection()`.
