# Database Design

> **Document Status:** Active (Phase 4 Complete — Live MongoDB Atlas Connected, 6 Collections & Indexes Verified)
> **Last Updated:** 2026-12-22

---

## 1. Database Engine & Connection

- **Engine:** MongoDB Atlas (reused existing free M0 cluster `JobTrackerCluster`, AWS / Mumbai `ap-south-1`, database `community_forum`, dedicated least-privilege SCRAM user `community_forum_app` scoped to `readWrite@community_forum`, restricted IP access list `<restricted-dev-ip>/32`)
- **ODM:** `mongoose@9.13.6` (bundled driver `mongodb@7.9.1`)
- **Connection Module:** `server/src/config/database.js`
  - Prevents duplicate concurrent connects via `activeConnectionPromise`.
  - Attaches `connected`, `disconnected`, and `error` listeners once.
  - Bounded retries (`MONGODB_MAX_RETRIES`, `MONGODB_RETRY_DELAY_MS`) and explicit timeouts (`MONGODB_SERVER_SELECTION_TIMEOUT_MS`, `MONGODB_CONNECT_TIMEOUT_MS`).
  - Falls back to `dns.setServers(['1.1.1.1', '8.8.8.8'])` on `querySrv ECONNREFUSED` (Windows Node.js c-ares SRV lookup issue).
  - Redacts `mongodb://` / `mongodb+srv://` credentials from error logs via `sanitizeMongoError`.
  - Sets `autoIndex: !env.isProduction`.

---

## 2. Entity Relationship Overview

```text
User ──1:N──► Discussion ──1:N──► Comment (self-ref parentComment for replies)
 │                │
 ├──M:N──► Community ◄──1:N── Discussion
 │
 ├──1:N──► Message (sender / recipient, grouped by conversationKey)
 └──1:N──► Notification (recipient / optional actor, polymorphic entityType + entityId)
```

---

## 3. Schemas / Models (`server/src/models/`)

All models use safe compilation (`mongoose.models.<Name> || mongoose.model('<Name>', schema)`), `{ timestamps: true }`, and are re-exported from `server/src/models/index.js`.

### 3.1 `User` (`User.model.js`)
- `fullName` (`String`, required, 2–100 chars), `username` (`String`, required, unique, lowercase, 3–30 chars, `/^[a-z0-9_]+$/`), `email` (`String`, required, unique, lowercase, max 254), `passwordHash` (`String`, required, **`select: false`**), `role` (`'user' | 'moderator' | 'admin'`, default `'user'`), `headline`, `bio` (max 300), `avatarUrl`, `isOnline`, `lastSeenAt`.
- **Indexes:** unique `username`, unique `email`.

### 3.2 `Community` (`Community.model.js`)
- `name` (3–80 chars), `slug` (unique, lowercase, `/^[a-z0-9-]+$/`), `category` (enum `COMMUNITY_CATEGORIES`), `description` (max 500), `accentColor`, `creator` (`ObjectId` ref `User`), `members` (`[ObjectId]` ref `User`), `memberCount` (`min: 0`).
- **Indexes:** unique `slug`, `{ category: 1, memberCount: -1 }`.

### 3.3 `Discussion` (`Discussion.model.js`)
- `title` (10–120 chars), `content` (20–10000 chars), `author` (`ObjectId` ref `User`, required), `community` (`ObjectId` ref `Community`, nullable), `category` (enum `COMMUNITY_CATEGORIES`), `tags` (`[String]`, deduplicated lowercase, max 5), `likes` (`[ObjectId]` ref `User`), `likeCount`, `commentCount`, `isDeleted`, `editedAt`.
- **Indexes:** `{ community: 1, createdAt: -1 }`, `{ category: 1, createdAt: -1 }`, `{ author: 1, createdAt: -1 }`, text index `{ title: 'text', content: 'text', tags: 'text' }`.

### 3.4 `Comment` (`Comment.model.js`)
- `discussion` (`ObjectId` ref `Discussion`, required), `author` (`ObjectId` ref `User`, required), `parentComment` (`ObjectId` ref `Comment`, default `null`), `content` (1–2000 chars), `likes`, `likeCount`, `isDeleted`, `editedAt`.
- **Indexes:** `{ discussion: 1, parentComment: 1, createdAt: 1 }`, `{ author: 1, createdAt: -1 }`.

### 3.5 `Message` (`Message.model.js` — Extended Phase 8 Task 1)
- `conversationKey` (`String`, required, canonical `<userA>:<userB>` sorted ObjectIds), `sender` (`ObjectId` ref `User`, required), `recipient` (`ObjectId` ref `User`, required), `content` (1–4000 chars), `clientMessageId` (`String`, optional, max 100 chars, idempotency key), `status` (`'sent' | 'delivered' | 'read'`, default `'sent'`), `deliveredAt`, `readAt`.
- **Indexes:** `{ conversationKey: 1, createdAt: 1 }`, `{ recipient: 1, readAt: 1 }`, `{ sender: 1, createdAt: -1 }`, `{ recipient: 1, createdAt: -1 }`, unique partial `{ conversationKey: 1, sender: 1, clientMessageId: 1 }` (`partialFilterExpression: { clientMessageId: { $type: 'string' } }`).

### 3.6 `Notification` (`Notification.model.js`)
- `recipient` (`ObjectId` ref `User`, required), `actor` (`ObjectId` ref `User`, nullable), `type` (`'comment' | 'reply' | 'like' | 'message' | 'community' | 'system'`), `message` (max 300), `entityType` (`'Discussion' | 'Comment' | 'Community' | 'Message' | null`), `entityId` (`ObjectId`, nullable), `isRead`, `readAt`.
- **Indexes:** `{ recipient: 1, isRead: 1, createdAt: -1 }`.
- **Phase 10 Task 2 Usage:** Reused with zero schema changes; both `comment` and `reply` notifications store `entityType: 'Discussion'` and `entityId: discussionId`.

### 3.7 `Session` (`Session.model.js` — Phase 5 Task 1)
- `user` (`ObjectId` ref `User`, required), `familyId` (`String`, required), `refreshTokenHash` (`String`, required, unique, **`select: false`**), `expiresAt` (`Date`, required), `isRevoked` (`Boolean`, default `false`), `revokedAt` (`Date`, nullable), `lastUsedAt` (`Date`).
- **Indexes:** unique `refreshTokenHash`, `{ user: 1, isRevoked: 1 }`, `{ familyId: 1 }`, TTL `{ expiresAt: 1 }` (`expireAfterSeconds: 0`).

### 3.8 `AuthToken` (`AuthToken.model.js` — Phase 5 Task 2)
- `user` (`ObjectId` ref `User`, required), `type` (`'email_verification' | 'password_reset'`), `tokenHash` (`String`, required, unique, **`select: false`**), `expiresAt` (`Date`, required), `consumedAt` (`Date`, nullable).
- **Indexes:** unique `tokenHash`, `{ user: 1, type: 1, consumedAt: 1 }`, TTL `{ expiresAt: 1 }` (`expireAfterSeconds: 0`).
- **Note:** `User` extended with `emailVerified`, `emailVerifiedAt`, `pendingEmail`, `isActive` (default `true`), `deactivatedAt`, `isDeleted` (default `false`), and `deletedAt`. `AuthToken.type` includes `'email_change'` with `metadata.newEmail`.

---

## 4. MongoDB Atlas Setup Guide

1. In MongoDB Atlas, create/open a cluster and a database user with read/write privileges for the chosen database.
2. Add your local IP address under **Network Access** (avoid `0.0.0.0/0` in production).
3. Copy the Node.js SRV connection string into `server/.env` as `MONGODB_URI=` (never commit `server/.env`).
4. Set `MONGODB_DB_NAME=community_forum` (or your preferred database name).
5. Run `npm run dev:server` and verify `GET http://localhost:5000/api/v1/health/ready` returns HTTP `200` with `database.isConnected: true`.
6. **Troubleshooting:** Check Atlas IP allowlist, URL-encode special characters in passwords, verify `MONGODB_URI` starts with `mongodb+srv://`, and inspect sanitized startup logs.
