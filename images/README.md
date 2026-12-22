# Project Screenshots Index

This directory stores genuine screenshots of the **Community Discussion Forum with Real-Time Chat** application for GitHub portfolio presentation.

> **Preferred Specification:** PNG format, 16:9 aspect ratio (`1920 × 1080`) for desktop captures, genuine mobile viewport (`390 × 844`) for responsive mobile capture, no sensitive data exposed.

---

## Captured Screenshots (10 / 14)

| Filename | Description | Resolution | Aspect Ratio | Capture Method | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `01-register.png` | Registration page (`/register`) with full name, username, email, and password fields | `1920 × 1080` | `16:9` | Automatic (headless Chrome) | Captured & Verified |
| `02-login.png` | Login page (`/login`) with email, password, and password-recovery link | `1920 × 1080` | `16:9` | Automatic (headless Chrome) | Captured & Verified |
| `03-dashboard.png` | Authenticated dashboard (`/dashboard`) showing real stats (`36` discussions, `276` comments, `2` active members, `0` unread messages), recent discussions, and activity | `1920 × 1080` | `16:9` | Automatic (CDP authenticated session) | Captured & Verified |
| `04-discussion-list.png` | Discussion feed (`/discussions`) with search, sort, category filters, and real discussion cards | `1920 × 1080` | `16:9` | Automatic (CDP authenticated session) | Captured & Verified |
| `05-create-discussion.png` | Create Discussion form (`/discussions/create`) | `1920 × 1080` | `16:9` | Automatic (CDP authenticated session) | Captured & Verified |
| `06-discussion-detail.png` | Discussion detail page (`/discussions/:id`) with thread info, tags, comments, and nested reply | `1920 × 1080` | `16:9` | Automatic (CDP authenticated session) | Captured & Verified |
| `07-comments-and-replies.png` | Comments section scrolled into view showing top-level comments and a nested 1-level reply | `1920 × 1080` | `16:9` | Automatic (CDP authenticated session) | Captured & Verified |
| `08-realtime-chat.png` | Real-time private chat (`/chat`) showing `Connected` status, deleted-message placeholder, `Read`/`Sent` receipts, and Edit/Delete controls | `1920 × 1080` | `16:9` | Automatic (CDP authenticated session) | Captured & Verified |
| `10-notifications.png` | Opened Topbar notification dropdown on `/dashboard` showing genuine empty state (`No notifications yet.`) | `1920 × 1080` | `16:9` | Automatic (CDP authenticated session) | Captured & Verified |
| `14-responsive-mobile.png` | Genuine mobile responsive dashboard layout (`390 × 844` viewport) | `390 × 844` | Mobile | Automatic (CDP authenticated session) | Captured & Verified |

---

## Remaining / Omitted Screenshots (4 / 14)

| Filename | Reason | Action Required |
| :--- | :--- | :--- |
| `09-online-presence.png` | No second authenticated peer was online during capture (`Offline · user`). Not fabricated. | Capture manually when a second account is genuinely online, or omit. |
| `11-mongodb-database.png` | MongoDB Atlas authenticated web UI was not open in the CDP session. | Capture manually (`community_forum` collections overview; hide URI, credentials, IPs, and user documents). |
| `12-api-testing.png` | Postman desktop UI is outside browser CDP access. | Capture manually (`GET http://localhost:5000/api/v1/health`, `200 OK`; hide headers/cookies/secrets). |
| `13-user-profile.png` | Captured image was **removed before commit** because the Account Security → Change Email section displayed a real personal email address (`*.gmail.com`). | Supply a redacted screenshot with the personal email blurred/cropped before committing. |

---

## Notes

- All committed images were visually inspected to confirm zero exposed `.env` values, credentials, JWTs, cookies, private IPs, or personal email addresses.
- Notice in `10-notifications.png`: the semi-transparent glassmorphic popover (`bg-white/95`) faintly reveals the underlying `New Discussion` button (genuine live UI rendering).
- Notice on `/profile` (observed during inspection): the top profile overview card currently still renders Phase 2 mock metadata (`Online (Mock)`), separate from the live Account Security section below it.
