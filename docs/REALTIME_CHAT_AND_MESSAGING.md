# Real-Time Chat and Messaging

> **Document Status:** Active (Phase 8 Manual Verification Recorded — Ready for Project-Owner Approval)
> **Last Updated:** 2026-12-22

---

## 1. Socket.IO Architecture

### 1.1 Backend Socket.IO Server (Phase 8 Task 1)
- **Initialization:** `server/src/sockets/index.js` attaches a singleton `Socket.IO` `Server` to the existing Node.js `http.Server` in `server/server.js` after `connectDatabase()` resolves (never creates a second server or multiple instances).
- **Lifecycle:** `closeSocketServer()` runs cleanly before `disconnectDatabase()` during graceful `SIGTERM`/`SIGINT` shutdown.
- **Configuration:** Reuses `corsOptions` (`CLIENT_URL`, `credentials: true`), explicit Engine.IO `allowRequest: verifySocketOrigin` (validates normalized HTTP `Origin` header against `env.clientUrl` for both HTTP long-polling and WebSocket upgrades; rejects untrusted and missing origins to prevent CSWSH), `pingInterval: 25000`, `pingTimeout: 20000`, `maxHttpBufferSize: 64 * 1024` (64KB), and per-socket event rate limiting (`30` events / `10s`).
- **Authentication:** `server/src/sockets/auth.middleware.js` authenticates handshakes strictly via the existing `HttpOnly` `access_token` cookie (rejects URL query-string tokens), reusing `verifyAccessToken`, active `Session` check, active/non-deleted `User` check, and `sanitizeUser`.

### 1.2 Frontend Socket.IO Client Integration (Phase 8 Task 2)
- **Socket Manager:** `client/src/sockets/socketClient.js` manages a singleton `socket.io-client` connection using `withCredentials: true` (HttpOnly cookie auth, zero JWTs in JS or query params), `autoConnect: false`, and reconnection backoff. Uses `VITE_SOCKET_URL` or derives the origin from `VITE_API_URL`.
- **REST & Utils:** `client/src/services/chatService.js` integrates `/api/v1/conversations` REST endpoints (`AbortController` support); `client/src/utils/chatUtils.js` provides `clientMessageId` generation, chronological merging/dedup, non-regressing `pending`/`failed`/`sent`/`delivered`/`read` status transitions, presence updates, and unread counters.
- **UI Components:** `ChatPage.jsx` (lazy-loaded in `AppRoutes.jsx` to code-split `socket.io-client` into a `70.93 kB` chunk), `ConversationList.jsx`, `ChatWindow.jsx`, and `NewConversationModal.jsx` are fully migrated off `MOCK_CONVERSATIONS`/`MOCK_MESSAGES`, supporting real-time messaging, safe retry with preserved `clientMessageId`, sender-only inline message editing (`Edited` indicator), sender-only soft deletion (confirmation modal + neutral placeholder), email-verification read-only gating with warning banner linking to `/verify-email`, member discovery & new 1:1 conversation initiation (`GET /api/v1/users`, `POST /api/v1/conversations`), room join/leave switching, debounced typing indicators, presence badges, read/delivery receipts, and reconnect reconciliation.

---

## 2. Socket.IO Events Catalog

### 2.1 Client → Server Events
| Event Name | Payload | Auth / Validation | Behavior |
| :--- | :--- | :--- | :--- |
| `conversation:join` | `{ conversationKey }` | Zod canonical key + participant check | Joins `conversation:<conversationKey>` room; emits `conversation:joined` or `conversation:rejected` |
| `conversation:leave` | `{ conversationKey }` | Zod canonical key | Leaves room and clears sender typing state |
| `message:send` | `{ conversationKey, content (1–4000), clientMessageId? }` | Live verified/active sender + participant check + active recipient check | Persists to MongoDB first (idempotent via `clientMessageId`), emits `message:new` to room + recipient user room (deduped), emits `message:ack` |
| `message:edit` | `{ conversationKey, messageId, content (1–4000) }` | Live verified/active sender + participant check + sender-only + `isDeleted: false` | Atomically updates `content` and `editedAt` (preserving `createdAt`) before broadcasting `message:updated` to room + recipient user room |
| `message:delete` | `{ conversationKey, messageId }` | Live verified/active sender + participant check + sender-only + `isDeleted: false` | Atomically soft-deletes (`isDeleted: true`, `deletedAt`, overwrites `content` with `This message was deleted`) before broadcasting `message:deleted` |
| `typing:start` | `{ conversationKey }` | Participant check + `400ms` throttle | Emits `typing:start` to other participant only (not persisted) |
| `typing:stop` | `{ conversationKey }` | Participant check | Clears typing state and emits `typing:stop` to other participant |
| `message:delivered` | `{ conversationKey, messageId }` | Intended recipient only | Atomically advances `status: 'sent' -> 'delivered'` (never regresses `'read'`); emits `message:receipt` |
| `message:read` | `{ conversationKey, messageIds? }` | Intended recipient only | Atomically advances `'sent' | 'delivered' -> 'read'`; emits `message:read_receipt` |

### 2.2 Server → Client Events
| Event Name | Payload | Description |
| :--- | :--- | :--- |
| `conversation:joined` | `{ conversationKey }` | Confirms room membership |
| `conversation:rejected` | `{ conversationKey?, code, message }` | Rejects invalid or unauthorized join |
| `message:new` | Serialized message object | Delivers newly persisted non-duplicate message |
| `message:updated` | Serialized message object | Broadcasts edited message (`content`, `editedAt`) to both participants |
| `message:deleted` | Redacted serialized message object | Broadcasts soft-deleted message (`isDeleted: true`, `deletedAt`, placeholder content) to both participants |
| `message:ack` | `{ messageId, clientMessageId, conversationKey, status, duplicate }` | Confirms message persistence to sender |
| `typing:start` / `typing:stop` | `{ conversationKey, userId }` | Broadcasts typing state to other participant |
| `message:receipt` | `{ messageId, conversationKey, senderId, recipientId, status, deliveredAt }` | Broadcasts delivery acknowledgment |
| `message:read_receipt` | `{ conversationKey, readerId, peerId, modifiedCount, readAt }` | Broadcasts read receipt |
| `presence:update` | `{ userId, isOnline, lastSeenAt }` | Broadcasts first-connect online / last-disconnect offline transitions |
| `chat:error` | `{ code, message }` | Sanitized operational/validation/rate-limit error |

---

## 3. Private Conversations, Rooms & Message Lifecycle

- **Conversation Key:** Canonical sorted pair of distinct 24-hex ObjectIds (`<smallerId>:<largerId>`).
- **Rooms:** `conversation:<conversationKey>` for active thread events and `user:<userId>` for per-user multi-tab delivery.
- **Authorization:** Participant membership is strictly derived from `conversationKey` and server-side `socket.data.user.id` / `req.user.id`. Client-supplied sender/recipient IDs are ignored.
- **Idempotency:** Unique partial compound index `{ conversationKey: 1, sender: 1, clientMessageId: 1 }` prevents duplicate message writes on retries and concurrent `11000` races.
- **Status Lifecycle:** `sent` (persisted) → `delivered` (recipient socket ack) → `read` (explicit recipient read ack). Non-regressing atomic updates prevent stale acks from downgrading `read` back to `delivered`.
- **Message Editing & Soft Deletion:** Senders can edit (`PATCH .../messages/:messageId` / `message:edit`) or soft-delete (`DELETE .../messages/:messageId` / `message:delete`) only their own active messages. Editing preserves `createdAt`, sets `editedAt`, and blocks deleted messages (`400 MESSAGE_DELETED`). Soft deletion sets `isDeleted: true`, `deletedAt`, and overwrites `content` in MongoDB with `'This message was deleted'`; `serializeMessage` independently redacts deleted messages (`content`, `editedAt: null`, `clientMessageId: null`) so original text is never exposed via REST history, conversation previews, or Socket.IO broadcasts.
- **Email-Verification Permissions:** Unverified users may open `/chat`, view existing conversations, read message history, and search members (`GET /api/v1/users`), but are blocked from initiating conversations, sending, editing, or deleting messages. `assertVerifiedActiveUser` checks live `User.emailVerified` in MongoDB at operation time so newly verified users gain full chat access immediately without re-login.
- **REST Integration:** `/api/v1/conversations`, `/api/v1/conversations/:conversationKey`, `/api/v1/conversations/:conversationKey/messages`, and `PATCH`/`DELETE /api/v1/conversations/:conversationKey/messages/:messageId` share `server/src/services/chat.service.js`.

---

## 4. Verification Summary (Automated vs. Manual)

- **Automated Verification:** **111/111** backend tests (49 suites, incl. live loopback `socketIntegration.test.js` covering Origin/cookie/session handshakes, multi-tab presence, room-scoped `message:updated`/`message:deleted`, `conversation:leave` isolation, and reconnection), **37/37** frontend tests (8 suites), Vite build (`196 modules`), and dual `npm audit` (`0 vulnerabilities`).
- **Manual Browser Verification (Project-Owner Reported — Passed):** 14/14 performed checks passed (socket auth, New Chat discovery/initiation, sending & refresh persistence, disconnect/reconnect, desktop/mobile responsive layout, editing + `Edited` indicator + live sync + refresh persistence, soft deletion + confirmation modal + live sync + refresh persistence + no original-content leak + conversation-list placeholder, unverified read access + disabled composer/New Chat + verification banner, and zero app console errors).
- **Explicitly Untested Manually:** Immediate chat permission unlock immediately after completing email verification (only one verified account and one unverified test account without a real verified Gmail address were available; covered by automated tests of `assertVerifiedActiveUser`).
