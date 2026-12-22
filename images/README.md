# Project Screenshots Index

This directory stores genuine screenshots of the **Community Discussion Forum with Real-Time Chat** application for GitHub portfolio presentation.

> **Preferred Specification:** PNG format, 16:9 aspect ratio, target resolution `1920 × 1080`, browser zoom `90–100%`, no sensitive data exposed.

---

## Captured Screenshots

| Filename | Description | Resolution | Aspect Ratio | Capture Method | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `01-register.png` | Registration page (`/register`) with full name, username, email, and password fields | `1920 × 1080` | `16:9` | Automatic (headless Chrome) | Captured & Verified |
| `02-login.png` | Login page (`/login`) with email, password, and password-recovery link | `1920 × 1080` | `16:9` | Automatic (headless Chrome) | Captured & Verified |

---

## Pending Manual Screenshots (Requires Authenticated Session / External Tools)

| Filename | Route / Tool | What to Capture | Redaction / Privacy Notes | Status |
| :--- | :--- | :--- | :--- | :--- |
| `03-dashboard.png` | `/dashboard` | Real-data Bento Grid stats, profile summary, recent discussions, activity, and conversations | Ensure no private email/token is visible | Pending manual capture |
| `04-discussion-list.png` | `/discussions` | Discussion cards, category filters, search, sorting, and pagination | Use public discussion content only | Pending manual capture |
| `05-create-discussion.png` | `/discussions/create` | Create Discussion form (title, category, tags, content) | Do not submit test data unnecessarily | Pending manual capture |
| `06-discussion-detail.png` | `/discussions/:id` | Real discussion detail page | Use public discussion content only | Pending manual capture |
| `07-comments-and-replies.png` | `/discussions/:id` | Comments and nested 1-level replies section | Avoid exposing private user details | Pending manual capture |
| `08-realtime-chat.png` | `/chat` | Real-time chat interface with an existing conversation | Avoid exposing private message content | Pending manual capture |
| `09-online-presence.png` | `/chat` | Online presence indicator (if a second session is online) | Omit if no genuine online user is available | Pending manual capture |
| `10-notifications.png` | Topbar bell dropdown | Opened notification dropdown (genuine items or empty state) | Do not fabricate unread notifications | Pending manual capture |
| `11-mongodb-database.png` | MongoDB Atlas UI | `community_forum` database collections overview | Hide connection strings, credentials, IPs, and user documents | Pending manual capture |
| `12-api-testing.png` | Postman / API client | `GET http://localhost:5000/api/v1/health` (`200 OK`) | Hide cookies, tokens, authorization headers, and secrets | Pending manual capture |
| `13-user-profile.png` | `/profile` | User profile & account security view | Hide personal email address and sensitive details | Pending manual capture |
| `14-responsive-mobile.png` | Mobile viewport (`390 × 844` or DevTools) | Genuine mobile layout of `/dashboard`, `/discussions`, or `/chat` | Keep actual aspect ratio; do not stretch to 16:9 | Pending manual capture |

---

## Manual Capture Procedure

1. Start both servers locally (`npm run dev:server` and `npm run dev:client`).
2. Open Chrome at `http://localhost:5173` and sign in with your existing account.
3. For desktop shots, maximize the window (target `1920 × 1080`, `100%` zoom) and capture using Chrome DevTools (`Ctrl+Shift+P` → `Capture screenshot`) or Windows Snipping Tool (`Win+Shift+S`).
4. Save each file using the exact filename above inside `images/`.
5. Inspect every image to confirm zero exposed `.env` values, credentials, tokens, cookies, personal emails, private IPs, or private messages before committing.
