# Project Screenshots Index

This directory stores screenshots of the **Community Discussion Forum with Real-Time Chat** application for GitHub portfolio presentation.

> **Preferred Specification:** PNG format, `1920 × 1080` (`16:9`) for desktop captures, genuine mobile viewport (`390 × 844`) for responsive mobile capture, no sensitive data exposed.

---

## Verified Screenshot Collection (14 / 14)

| Filename | Description | Format | Resolution | Aspect Ratio | Size | Capture Method | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `01-register.png` | Registration page (`/register`) with full name, username, email, and password fields | PNG | `1920 × 1080` | `16:9` | `54,804 B` | Automatic (headless Chrome) | Verified |
| `02-login.png` | Login page (`/login`) with email, password, and password-recovery link | PNG | `1920 × 1080` | `16:9` | `44,338 B` | Automatic (headless Chrome) | Verified |
| `03-dashboard.png` | Authenticated dashboard (`/dashboard`) showing live stats, recent discussions, and activity | PNG | `1920 × 1080` | `16:9` | `213,231 B` | Automatic (CDP) | Verified |
| `04-discussion-list.png` | Discussion feed (`/discussions`) with search, sort, category filters, and real discussion cards | PNG | `1920 × 1080` | `16:9` | `166,584 B` | Automatic (CDP) | Verified |
| `05-create-discussion.png` | Create Discussion form (`/discussions/create`) | PNG | `1920 × 1080` | `16:9` | `76,356 B` | Automatic (CDP) | Verified |
| `06-discussion-detail.png` | Discussion detail page (`/discussions/:id`) with thread info, tags, comments, and nested reply | PNG | `1920 × 1080` | `16:9` | `134,542 B` | Automatic (CDP) | Verified |
| `07-comments-and-replies.png` | Comments section showing top-level comments and a nested 1-level reply | PNG | `1920 × 1080` | `16:9` | `129,326 B` | Automatic (CDP) | Verified |
| `08-realtime-chat.png` | Real-time private chat (`/chat`) showing `Connected` status, deleted placeholder, `Read`/`Sent` receipts, and Edit/Delete controls | PNG | `1920 × 1080` | `16:9` | `91,051 B` | Automatic (CDP) | Verified |
| `09-online-presence.png` | Real-time private chat (`/chat`) showing `Test Account 2` genuinely online (green indicator & `Online · user`) | PNG | `1920 × 1080` | `16:9` | `97,097 B` | Manual (User-supplied) | Verified |
| `10-notifications.png` | Opened Topbar notification dropdown on `/dashboard` showing genuine empty state (`No notifications yet.`) | PNG | `1920 × 1080` | `16:9` | `220,720 B` | Automatic (CDP) | Verified |
| `11-mongodb-database.png` | MongoDB Atlas `community_forum` collections overview (8 collections, document counts, indexes) | PNG | `1920 × 1080` | `16:9` | `94,355 B` | Manual (User-supplied) | Verified |
| `12-api-testing.png` | Postman `GET http://localhost:5000/api/v1/health` returning `200 OK` JSON envelope | PNG | `1920 × 1020` | `1.88:1` | `114,665 B` | Manual (User-supplied) | Verified |
| `13-user-profile.png` | Redacted user profile & Account Security view (personal email removed) | PNG | `1672 × 941` | `16:9` | `927,360 B` | Manual (User-supplied, redacted) | Verified (minor visual notes) |
| `14-responsive-mobile.png` | Responsive mobile dashboard layout (`390 × 844` viewport) | PNG | `390 × 844` | Mobile (`0.46:1`) | `54,719 B` | Automatic (CDP) | Verified |

---

## Known Visual / Presentation Notes

- All 14 files are verified genuine PNGs with zero exposed `.env` values, credentials, MongoDB URIs, JWTs, cookies, CSRF tokens, private IPs, or personal email addresses.
- `10-notifications.png`: Glassmorphic popover (`bg-white/95`) faintly reveals the underlying `New Discussion` button (genuine live rendering).
- `11-mongodb-database.png`: Sidebar lists sibling database names on the same M0 cluster (no credentials or private records shown).
- `12-api-testing.png`: Dimensions are `1920 × 1020` (Postman desktop window capture, accepted as-is).
- `13-user-profile.png`: Personal email is redacted and `Online (Mock)` badge text is removed; minor text-rendering artifacts from editing/redaction are visible at full resolution (e.g., `"MEMBER PBOFILE"`, `"saalales"`, `"Taliwind"`, `"email addrees"`), and resolution is `1672 × 941`.
