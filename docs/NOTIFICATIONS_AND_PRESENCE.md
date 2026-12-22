# Notifications and Presence

> **Document Status:** Active (Backend & Frontend Notifications Implemented in Phase 10 Tasks 2–3; Manual Verification & Closure Review Pending)
> **Last Updated:** 2026-12-23

---

## 1. Notifications System (Backend Implemented — Phase 10 Task 2)

- **Trigger Events (Approved Scope):**
  - New top-level comment (`createComment` in `comment.service.js`): notifies `discussion.author` (`type: 'comment'`, `entityType: 'Discussion'`, `entityId: discussionId`).
  - Reply to an existing comment (`createReply` in `comment.service.js`): notifies **only** `parent.author` (`type: 'reply'`, `entityType: 'Discussion'`, `entityId: discussionId`).
  - Self-notifications are skipped. Like, community, and private chat message notifications are intentionally excluded (chat keeps its existing unread indicators).
- **Non-Blocking Persistence:** `createNotificationSafely` catches persistence/delivery errors so notification failures never abort comment or reply creation or skew `Discussion.commentCount`.
- **Storage & Schema:** Reuses the existing `Notification` model (`server/src/models/Notification.model.js`, index `{ recipient: 1, isRead: 1, createdAt: -1 }`) with **zero schema changes**. Messages are trimmed/normalized and truncated to `300` characters.
- **Socket.IO Delivery (Server → Client, strictly `user:<recipientId>`):**
  - `notification:new`: `{ id, type, message, actor, entityType, entityId, isRead, readAt, createdAt }` (emitted only after successful DB write).
  - `notification:read`: `{ notificationId, readAt }`.
  - `notification:all_read`: `{ modifiedCount, readAt }`.
- **REST Endpoints (`/api/v1/notifications`, `requireAuth`; `requireCsrf` on `PATCH`; no `requireVerifiedEmail`):**
  - `GET /`, `GET /unread-count`, `PATCH /:id/read` (atomic, idempotent, `404` for non-owned/missing), and `PATCH /read-all`.
- **Frontend Integration (Implemented — Phase 10 Task 3):**
  - `client/src/services/notificationService.js` wraps all 4 REST endpoints using the existing Axios `api` client (CSRF + single-flight refresh included).
  - `client/src/utils/notificationUtils.js` provides deduplication, chronological sorting, atomic read/all-read updates, unread reconciliation, `99+` badge formatting, `Deleted User` fallback, and strict `Discussion` ObjectId route resolution (`/discussions/:id` only).
  - `client/src/context/NotificationContext.jsx` mounts inside `AppLayout.jsx` (authenticated shell only), owns the shared `socket.io-client` singleton connect/disconnect lifecycle so real-time notifications work across all authenticated routes, resets state on logout/user switch, and reconciles missed notifications on reconnect.
  - `ChatPage.jsx` no longer calls `disconnectChatSocket()` on unmount; it attaches/detaches only its own chat listeners via `socket.off(...)`.
  - `client/src/components/notifications/NotificationDropdown.jsx` replaces the `Topbar` placeholder with an unread badge, keyboard-accessible glassmorphic popover, optimistic mark-as-read with rollback, mark-all-read, loading/empty/error states, and safe discussion navigation.

---

## 2. Online Presence System (Implemented — Phase 8 Task 1)

- **Tracking Mechanism:** Single-server in-memory `Map<userId, Set<socketId>>` in `server/src/sockets/presence.js`.
- **Multi-Tab Support:** User is marked online on their **first** active socket connection (`isFirstConnection: true`) and offline **only** when their **last** active socket disconnects (`isLastConnection: true`).
- **Broadcasting:** Emits `presence:update` (`{ userId, isOnline, lastSeenAt }`) on first-connect and last-disconnect transitions. Clients cannot spoof another user's presence.
- **Typing Cleanup:** `clearUserTyping(userId)` removes active typing entries and broadcasts `typing:stop` to affected rooms on unexpected disconnects.
- **Scaling Limitation:** In-memory presence is scoped to a single Node.js instance; horizontal scaling requires a shared adapter (e.g., Redis Pub/Sub / `@socket.io/redis-adapter`).
- **Automated Integration Coverage (Phase 11 Task 3):** `server/tests/socketIntegration.test.js` verifies live loopback `user:<id>` personal-room delivery of `notification:new`, `notification:read`, and `notification:all_read` across multiple tabs (isolated from unrelated users) and multi-tab online/offline presence transitions.
