# Application Workflows and Data Flow

> **Document Status:** Active (Reflects actual implemented codebase through Phase 11 & Screenshot Collection)
> **Last Updated:** 2026-12-23

This guide traces how data moves through the **Community Discussion Forum with Real-Time Chat** modular monolith across React (`client/`), Express + Socket.IO (`server/`), and MongoDB Atlas.

---

## 1. End-to-End Request & Real-Time Flow

```mermaid
flowchart LR
    U["Browser (React 19 + Vite)"] -->|"Axios (withCredentials + X-CSRF-Token)"| E["Express 4 API (/api/v1)"]
    U -->|"Socket.IO Client (HttpOnly Cookie)"| S["Socket.IO Server (shared http.Server)"]
    E --> M["Middleware: Helmet, CORS, Rate Limit, Auth, CSRF, Zod 4"]
    M --> C["Controllers -> Services"]
    S --> SA["Origin CSWSH Check + Cookie Session Auth"]
    SA --> CS["Chat & Presence Services"]
    C --> DB[("MongoDB Atlas (Mongoose 9)")]
    CS --> DB
```

---

## 2. Authentication, Refresh Rotation & CSRF Flow

- Passwords hashed with `bcryptjs` (12 salt rounds).
- Access JWT (`15m`) and Refresh JWT (`7d`) are stored exclusively in `HttpOnly`, `SameSite=lax` cookies (`Secure` in production) — never in `localStorage` or `sessionStorage`.
- Refresh tokens are stored in MongoDB `Session` only as SHA-256 hashes (`select: false`).
- Mutating endpoints require the double-submit `csrf_token` cookie + `X-CSRF-Token` header verified with `crypto.timingSafeEqual`.

```mermaid
sequenceDiagram
    participant C as React Client (api.js)
    participant A as Express /api/v1/auth
    participant DB as MongoDB (User + Session)

    C->>A: POST /login { email, password }
    A->>DB: Verify bcrypt hash & create Session(familyId, refreshHash)
    A-->>C: Set-Cookie access_token, refresh_token (HttpOnly) + csrf_token

    C->>A: GET /discussions (Cookie: access_token)
    A-->>C: 401 TOKEN_EXPIRED
    C->>A: POST /refresh (Cookie: refresh_token + Header: X-CSRF-Token)
    A->>DB: Atomic findOneAndUpdate rotating refreshHash
    alt Reuse detected (revoked/mismatched token)
        A->>DB: Revoke entire familyId
        A-->>C: 401 TOKEN_REUSE_DETECTED
    else Valid rotation
        A-->>C: New access_token + refresh_token cookies
        C->>A: Retry original GET /discussions
        A-->>C: 200 OK
    end
```

- **Email Verification & Recovery:** Single-use SHA-256 hashed tokens in `AuthToken` (TTL-indexed). `forgot-password` and `resend-verification` return identical generic responses to prevent account enumeration. Password reset and email change run inside Mongoose transactions and revoke active sessions.
- **Account Deletion:** Transactional PII anonymization (`Deleted User`, unusable `passwordHash`), session revocation, token deletion, and notification actor scrubbing.

---

## 3. Discussion & Comment Lifecycle

- **Discussions (`/api/v1/discussions`):** `requireAuth` on all routes; `requireCsrf` + `requireVerifiedEmail` on `POST`/`PATCH`/`DELETE`. Edit/soft-delete allowed for original author, `moderator`, or `admin` using atomic `findOneAndUpdate({ _id, isDeleted: false, ... })`.
- **Search / Filter / Sort / Pagination:** MongoDB `$text` search over `title`, `content`, `tags`; filters for `community`, `category`, `author`, `tag`; allowlisted sort map (`newest`, `oldest`, `popular`, `most_commented`); paginated `{ items, pagination }`.
- **Comments & 1-Level Replies (`/api/v1/discussions/:discussionId/comments`):**
  - Strictly one nesting level (`parentComment` must be `null`).
  - Editing (`PATCH`) is **author-only**; deletion (`DELETE`) allows author, `moderator`, or `admin`.
  - Soft-deleted parent comments with active replies render `[This comment has been deleted]` placeholders while preserving replies; childless deleted comments are hidden.
  - Known limitation `P7-01`: comment soft deletion and `Discussion.commentCount` decrement execute as two separate atomic writes rather than one transaction.

---

## 4. Real-Time Chat & Shared Socket.IO Lifecycle

```mermaid
sequenceDiagram
    participant A as Client A (NotificationProvider / ChatPage)
    participant IO as Socket.IO Server
    participant DB as MongoDB (Message + User)
    participant B as Client B (user:B room)

    A->>IO: WS Handshake (Origin + HttpOnly access_token)
    IO->>IO: verifySocketOrigin() + authenticateSocket()
    IO-->>A: Connected (joins room user:A)

    A->>IO: message:send { conversationKey, content, clientMessageId }
    IO->>DB: assertVerifiedActiveUser(A) + active recipient check
    IO->>DB: Message.create() (unique partial index prevents duplicates)
    IO-->>A: message:ack { messageId, clientMessageId, status: sent }
    IO-->>B: message:new (deduplicated via conversation + user room)
    B->>IO: message:delivered { conversationKey, messageId }
    IO->>DB: Atomic sent -> delivered (never regresses read)
    IO-->>A: message:receipt
```

- **Shared Connection:** `NotificationProvider` (`client/src/context/NotificationContext.jsx`) mounted inside `AppLayout.jsx` owns the single `socket.io-client` connection across all protected routes and disconnects cleanly on logout. `ChatPage.jsx` attaches/detaches only its own 14 chat listeners via `socket.off(...)` on unmount.
- **Canonical Conversation Key:** Sorted `<smallerObjectId>:<largerObjectId>` prevents duplicate 1:1 threads.
- **Message Editing & Soft Deletion:** Sender-only atomic `findOneAndUpdate` with `isDeleted: { $ne: true }` (supports legacy messages missing `isDeleted`). Soft deletion overwrites `content` with `'This message was deleted'` and `serializeMessage` independently redacts `content`, `editedAt`, and `clientMessageId`.
- **Presence & Typing:** In-memory `Map<userId, Set<socketId>>` tracks multi-tab presence (single-server limitation `P8-02`). Typing events are throttled (`400ms`) and cleared on disconnect or message send.

---

## 5. Notifications & Dashboard Aggregation

- **Notifications (`/api/v1/notifications`):**
  - Triggers: `createComment` notifies `discussion.author` (`type: 'comment'`); `createReply` notifies **only** `parent.author` (`type: 'reply'`). Both store `entityType: 'Discussion', entityId: discussionId` and run inside `createNotificationSafely` so notification failures never break comment/reply creation.
  - Self-notifications are skipped. Likes, communities, and private chat messages are intentionally excluded from the notification bell.
  - Reading/marking read requires `requireAuth` (no `requireVerifiedEmail`); `PATCH` routes enforce `requireCsrf`, strict `recipient: req.user.id` scoping, and atomic `isRead: false -> true`.
  - Real-time fan-out via `notification:new`, `notification:read`, and `notification:all_read` to `user:<recipientId>`.
- **Dashboard (`GET /api/v1/dashboard`):** Executes parallel read-only Mongoose queries (`Promise.all`) for scoped counts (`totalDiscussions`, `userDiscussions`, `totalComments`, `userComments`, `activeMembers`, `unreadMessages` excluding deleted, `conversationCount`), recent/top discussions, latest active-thread comment activity, and top 3 conversations.

---

## 6. Data Sources & Seeded Data

This application is a standard full-stack MERN platform with **no machine-learning model, recommendation engine, or external dataset**.

| Source | Script / Mechanism | Record Counts | Safety Controls |
| :--- | :--- | :--- | :--- |
| Discussion seed | `npm run seed:discussions` (`scripts/seed-discussions.js`) | `35` realistic discussions (`5` across each of `7` categories) | Production guard, exact `community_forum` DB check, deterministic SHA-256 ObjectIds (idempotent), `--dry-run`, interactive `SEED` confirmation |
| Comment seed | `npm run seed:comments` (`scripts/seed-comments.js`) | `200` top-level comments + `76` one-level replies (`276` total) | Same safety guards; recalculates active `commentCount` and normalizes seeded `likeCount` |
| Users, manual discussions & chat | Created through app UI during manual testing | `4` users in Atlas (`2` active verified/unverified test accounts visible on dashboard), `37` discussions total, `3` chat messages | No credentials stored in repo or scripts |

---

## 7. Startup, Failure Handling & Graceful Shutdown

1. `server/src/config/env.js` loads `.env` relative to `server/` and validates all variables with **Zod 4** (exits cleanly if invalid).
2. `server/src/config/database.js` connects to MongoDB Atlas with bounded retries, credential redaction, and targeted `querySrv ECONNREFUSED` DNS fallback.
3. Only after MongoDB connects does `server/server.js` initialize `initSocketServer(httpServer)` and call `httpServer.listen(env.port)`.
4. On `SIGTERM`/`SIGINT`, shutdown executes in strict order: `closeSocketServer()` → `server.close()` → `disconnectDatabase()` (duplicate-signal safe).
5. Readiness endpoints (`/api/v1/health/ready`) return `503 DATABASE_NOT_READY` whenever MongoDB is disconnected.
