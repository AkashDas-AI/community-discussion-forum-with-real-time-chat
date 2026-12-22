# Notifications and Presence

> **Document Status:** Active (Online Presence Backend Implemented in Phase 8 Task 1; Notifications Pending Phase 10)
> **Last Updated:** 2026-12-22

---

## 1. Notifications System

*To be documented as notifications are implemented:*
- **Trigger Events:** New comment on discussion, reply to comment, new private message, mentions, etc.
- **Storage & Schema:** Notification persistence, read/unread state, timestamps
- **Delivery:** Real-time push via Socket.IO + REST fallback for unread history
- **User Actions:** Mark as read, mark all as read, clear/delete

---

## 2. Online Presence System (Implemented — Phase 8 Task 1)

- **Tracking Mechanism:** Single-server in-memory `Map<userId, Set<socketId>>` in `server/src/sockets/presence.js`.
- **Multi-Tab Support:** User is marked online on their **first** active socket connection (`isFirstConnection: true`) and offline **only** when their **last** active socket disconnects (`isLastConnection: true`).
- **Broadcasting:** Emits `presence:update` (`{ userId, isOnline, lastSeenAt }`) on first-connect and last-disconnect transitions. Clients cannot spoof another user's presence.
- **Typing Cleanup:** `clearUserTyping(userId)` removes active typing entries and broadcasts `typing:stop` to affected rooms on unexpected disconnects.
- **Scaling Limitation:** In-memory presence is scoped to a single Node.js instance; horizontal scaling requires a shared adapter (e.g., Redis Pub/Sub / `@socket.io/redis-adapter`).
