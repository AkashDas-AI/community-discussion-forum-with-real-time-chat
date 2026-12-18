# Notifications and Presence

> **Document Status:** Initialized (Pre-Implementation)
> **Last Updated:** 2026-12-18

---

## 1. Notifications System

*To be documented as notifications are implemented:*
- **Trigger Events:** New comment on discussion, reply to comment, new private message, mentions, etc.
- **Storage & Schema:** Notification persistence, read/unread state, timestamps
- **Delivery:** Real-time push via Socket.IO + REST fallback for unread history
- **User Actions:** Mark as read, mark all as read, clear/delete

---

## 2. Online Presence System

*To be documented as presence tracking is implemented:*
- **Tracking Mechanism:** In-memory map / Redis / multi-tab socket tracking (`userId` ↔ `socketIds`)
- **Status Transitions:** Online, offline, last-seen timestamp updates
- **Broadcasting:** Presence updates emitted to relevant peers/conversations
- **Edge Cases:** Multiple concurrent browser tabs, unexpected disconnects, reconnects
