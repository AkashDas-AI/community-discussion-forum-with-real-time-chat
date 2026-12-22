# Community Discussion Forum with Real-Time Chat

A full-stack MERN platform combining topic-based technical discussions, one-level threaded comments and replies, secure cookie-based authentication, private real-time 1:1 messaging with Socket.IO, multi-tab online presence, persistent notifications, and a data-driven community dashboard.

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0F172A)
![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js 22](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express 4](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Mongoose 9](https://img.shields.io/badge/Mongoose-9-880000)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-010101?logo=socketdotio&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-Auth-000000?logo=jsonwebtokens&logoColor=white)
![Zod 4](https://img.shields.io/badge/Zod-4-3E67B1?logo=zod&logoColor=white)
![Node.js Test Runner](https://img.shields.io/badge/Tests-node%3Atest-339933?logo=nodedotjs&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)
![MIT License](https://img.shields.io/badge/License-MIT-blue)

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Application Screenshots](#application-screenshots)
- [Core Application Workflows](#core-application-workflows)
- [Authentication and Security](#authentication-and-security)
- [Real-Time Communication](#real-time-communication)
- [Database Design](#database-design)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [Database Seeding](#database-seeding)
- [Testing and Coverage](#testing-and-coverage)
- [Production Build](#production-build)
- [Continuous Integration](#continuous-integration)
- [Technical Documentation](#technical-documentation)
- [Known Limitations](#known-limitations)
- [Future Improvements](#future-improvements)
- [License](#license)
- [Author](#author)

## Project Overview

Community Discussion Forum with Real-Time Chat is a modular monolithic MERN web application designed to demonstrate end-to-end full-stack engineering: structured REST APIs, database modeling, session-backed authentication, role and verification-based authorization, real-time WebSocket communication, automated testing, and technical documentation.

The application is implemented across React (`client/`), Node.js with Express and Socket.IO (`server/`), and MongoDB Atlas via Mongoose. It does not use machine-learning models or external datasets; all live statistics and activity feeds are derived directly from persisted application records.

## Key Features

### Implemented Features
- **Authentication and Account Lifecycle:** Registration, login, logout, logout-all devices, persistent MongoDB sessions, rotating refresh tokens with reuse detection, email verification, password recovery, password change, verified email change, account deactivation, and transactional permanent account deletion with PII anonymization.
- **Discussions:** Full CRUD with soft deletion, keyword text search, category and tag filtering, allowlisted sorting (`newest`, `oldest`, `popular`, `most_commented`), pagination, ownership and `moderator`/`admin` authorization, and verified-email enforcement on write routes.
- **Comments and One-Level Replies:** Paginated top-level comments (`oldest`/`newest`), strictly one-level nested replies, author-only editing, author/moderator/admin soft deletion, deleted-parent placeholder retention when active replies exist, and automatic `commentCount` synchronization.
- **Private Real-Time Chat:** Authenticated Socket.IO 1:1 messaging, member discovery (`GET /api/v1/users`), canonical conversation initiation (`POST /api/v1/conversations`), persistence-before-broadcast delivery, `clientMessageId` idempotency, non-regressing `sent`/`delivered`/`read` receipts, multi-tab online presence, throttled typing indicators, sender-only inline message editing, sender-only soft deletion with content redaction, and live email-verification write gating.
- **Notifications:** Persistent backend notification records for new comments (to discussion author) and replies (to parent comment author), self-notification prevention, non-blocking trigger execution, recipient-scoped REST APIs, real-time Socket.IO delivery (`notification:new`, `notification:read`, `notification:all_read`), optimistic mark-as-read and mark-all-read in the Topbar dropdown, and a shared Socket.IO lifecycle across all protected routes.
- **Dashboard:** Single round-trip `GET /api/v1/dashboard` endpoint aggregating scoped user/community counts, recent discussions, most-discussed threads, latest active-thread comment activity, and top 3 conversation previews with redacted deleted messages.

### Preview or Deferred Features
- **Communities (`CommunitiesPage`, `CommunityDetailPage`):** UI preview screens currently powered by local mock data (`client/src/data/mockData.js`). Backend community routes are not yet mounted.
- **Discussion and Comment Likes:** Schema fields (`likes`, `likeCount`) exist in MongoDB models, but like/unlike REST API endpoints are not yet implemented.
- **Chat Message Notifications:** Intentionally excluded from the notification bell; chat maintains its own unread indicators separately.

## Technology Stack

### Frontend (`client/`)
- **React 19** and **React Router DOM 7** for UI composition and route protection.
- **Vite 6** with **Tailwind CSS v4** for development and optimized production bundling.
- **Axios** for centralized API communication, CSRF header injection, and single-flight token refresh.
- **Context API** (`AuthContext`, `NotificationContext`) for authenticated session and shared real-time state.
- **Socket.IO Client 4.8** for real-time messaging, presence, typing, receipts, and notifications.

### Backend (`server/`)
- **Node.js 22 (ES Modules)** and **Express 4** organized into layered modules.
- **Mongoose 9** (`mongodb` 7 driver) with **MongoDB Atlas**.
- **Socket.IO 4.8** attached directly to the Express HTTP server.
- **JWT (`jsonwebtoken`)**, **bcryptjs** (12 salt rounds), and **cookie-parser** for authentication and sessions.
- **Zod 4** for startup environment validation and HTTP/Socket.IO request validation.
- **Helmet**, **CORS**, **express-rate-limit**, and **Nodemailer** for security headers, origin control, throttling, and optional SMTP email delivery.

### Testing and Tooling
- **Node.js built-in test runner** (`node:test`, `node:assert/strict`, native `fetch`, native `WebSocket`, and `--experimental-test-coverage`).
- **GitHub Actions** for continuous integration.

## System Architecture

The application follows a **modular monolithic architecture** with clear layer boundaries:

```text
Browser (React 19 + Vite + Tailwind CSS v4)
  |-- HTTP / REST (Axios, withCredentials, X-CSRF-Token) --> Express 4 (/api/v1)
  |                                                             |-- Helmet, CORS, Rate Limit
  |                                                             |-- Auth, CSRF, Verified Email, Zod 4
  |                                                             |-- Controllers -> Services -> Mongoose 9
  |                                                             v
  |                                                       MongoDB Atlas
  |                                                             ^
  '-- WebSocket (Socket.IO Client, HttpOnly Cookie) ------> Socket.IO Server (shared http.Server)
                                                                |-- Origin CSWSH Check (allowRequest)
                                                                '-- Cookie Session Auth -> Chat & Presence
```

See [docs/SYSTEM_ARCHITECTURE.md](./docs/SYSTEM_ARCHITECTURE.md) and [docs/APPLICATION_WORKFLOWS_AND_DATA_FLOW.md](./docs/APPLICATION_WORKFLOWS_AND_DATA_FLOW.md) for detailed architecture and sequence diagrams.

## Application Screenshots

All screenshots are genuine PNG captures stored in [`images/`](./images) with sensitive values removed or excluded. See [images/README.md](./images/README.md) for full metadata.

| Registration (`01-register.png`) | Login (`02-login.png`) |
| :---: | :---: |
| ![Registration page](./images/01-register.png) | ![Login page](./images/02-login.png) |

| Dashboard (`03-dashboard.png`) | Discussion Feed (`04-discussion-list.png`) |
| :---: | :---: |
| ![Authenticated dashboard with live statistics](./images/03-dashboard.png) | ![Discussion list with search, sort, and category filters](./images/04-discussion-list.png) |

| Create Discussion (`05-create-discussion.png`) | Discussion Detail (`06-discussion-detail.png`) |
| :---: | :---: |
| ![Create discussion form](./images/05-create-discussion.png) | ![Discussion detail page with thread info and tags](./images/06-discussion-detail.png) |

| Comments and Replies (`07-comments-and-replies.png`) | Real-Time Chat (`08-realtime-chat.png`) |
| :---: | :---: |
| ![Comments and nested one-level replies](./images/07-comments-and-replies.png) | ![Real-time private chat with receipts and message controls](./images/08-realtime-chat.png) |

| Online Presence (`09-online-presence.png`) | Notifications (`10-notifications.png`) |
| :---: | :---: |
| ![Private chat showing online peer indicator](./images/09-online-presence.png) | ![Topbar notification dropdown empty state](./images/10-notifications.png) |

| MongoDB Atlas Overview (`11-mongodb-database.png`) | API Testing in Postman (`12-api-testing.png`) |
| :---: | :---: |
| ![MongoDB Atlas community_forum collections overview](./images/11-mongodb-database.png) | ![Postman GET /api/v1/health 200 OK response](./images/12-api-testing.png) |

| User Profile (`13-user-profile.png`) | Responsive Mobile (`14-responsive-mobile.png`) |
| :---: | :---: |
| ![Redacted user profile and account security view](./images/13-user-profile.png) | ![Responsive mobile dashboard at 390x844 viewport](./images/14-responsive-mobile.png) |

## Core Application Workflows

- **Request Lifecycle:** `Request -> Helmet -> CORS -> Cookie Parser -> Body Parser (100kb) -> Rate Limiter -> Route Middleware -> Zod 4 Validation -> Controller -> Service -> Mongoose Model -> Standardized JSON Envelope`.
- **Token Refresh Queue:** When concurrent requests receive `401`, Axios queues them behind a single `POST /api/v1/auth/refresh` call to avoid triggering false refresh-token reuse detection.
- **Startup and Graceful Shutdown:** Validates environment variables with Zod 4, connects to MongoDB Atlas (with bounded retries), initializes Socket.IO, and binds the HTTP server. On `SIGTERM`/`SIGINT`, closes Socket.IO, drains HTTP connections, and disconnects MongoDB in order.

## Authentication and Security

- **Password Hashing:** `bcryptjs` with 12 salt rounds and a 72-byte maximum length check.
- **HttpOnly JWT Cookies:** Short-lived access tokens (`15m`) and rotating refresh tokens (`7d`) stored strictly in `HttpOnly`, `SameSite=lax` cookies (`Secure` in production). No JWTs are stored in `localStorage` or `sessionStorage`.
- **Session Persistence and Reuse Detection:** Refresh tokens are stored in MongoDB `Session` only as SHA-256 hashes (`select: false`). Replaying a rotated token revokes the entire `familyId`.
- **CSRF Protection:** Double-submit cookie (`csrf_token` + `X-CSRF-Token` header) verified using `crypto.timingSafeEqual` on state-changing routes.
- **Email Verification and Recovery:** Single-use SHA-256 hashed tokens in `AuthToken` with TTL expiry, generic responses to prevent account enumeration, and transactional password-reset and email-change flows.
- **Input, Transport, and Socket Protection:** Helmet headers, exact-origin CORS, explicit `TRUST_PROXY` configuration, draft-7 rate-limit headers, Zod 4 validation, public/private user serializer separation, and Engine.IO `allowRequest` Origin validation on Socket.IO handshakes to prevent CSWSH.

## Real-Time Communication

- **Shared Socket Lifecycle:** `NotificationProvider` (mounted inside `AppLayout`) owns the single authenticated `socket.io-client` connection across all protected routes and disconnects cleanly on logout. `ChatPage` attaches and detaches only its own chat listeners via `socket.off(...)` on unmount.
- **Canonical Conversation Keys:** Sorted `<smallerObjectId>:<largerObjectId>` pairs prevent duplicate 1:1 conversations without an extra collection.
- **Persistence Before Broadcast:** Messages are persisted in MongoDB before Socket.IO emits `message:new`, `message:updated`, or `message:deleted`.
- **Idempotency and Receipts:** Client-generated `clientMessageId` values paired with a unique partial compound index handle retries and concurrent `11000` races. Delivery and read updates are atomic and non-regressing (`sent -> delivered -> read`).
- **Presence and Typing:** In-memory `Map<userId, Set<socketId>>` tracks multi-tab connections (online on first tab, offline only on last tab). Typing indicators are throttled (`400ms`) and cleared on disconnect or send.
- **Editing and Soft Deletion:** Sender-only atomic updates using `isDeleted: { $ne: true }` (supporting legacy records missing `isDeleted`). Soft deletion overwrites stored content with `This message was deleted` and `serializeMessage` independently redacts deleted metadata.

## Database Design

Eight Mongoose 9 collections are stored in MongoDB Atlas (`community_forum`):

| Collection | Purpose | Notable Indexes |
| :--- | :--- | :--- |
| `users` | Accounts, roles, verification state, profile, anonymization flags | unique `username`, unique `email` |
| `sessions` | Hashed refresh tokens, `familyId`, revocation state | unique `refreshTokenHash`, `{ user, isRevoked }`, `{ familyId }`, TTL `expiresAt` |
| `authtokens` | Single-use hashed verification, reset, and email-change tokens | unique `tokenHash`, `{ user, type, consumedAt }`, TTL `expiresAt` |
| `discussions` | Forum posts, categories, tags, soft delete, comment count | `{ community, createdAt }`, `{ category, createdAt }`, `{ author, createdAt }`, text index |
| `comments` | Top-level comments and one-level replies | `{ discussion, parentComment, createdAt }`, `{ author, createdAt }` |
| `messages` | Private 1:1 messages, receipts, edit/delete state | `{ conversationKey, createdAt }`, `{ recipient, readAt }`, unique partial `{ conversationKey, sender, clientMessageId }` |
| `notifications` | Persistent comment and reply notifications | `{ recipient, isRead, createdAt }` |
| `communities` | Schema ready for future community API integration | unique `slug`, `{ category, memberCount }` |

## Project Structure

```text
Community Discussion Forum with Real-Time Chat/
|-- .github/
|   '-- workflows/
|       '-- ci.yml             # Minimal Node.js 22 CI workflow
|-- client/
|   |-- src/
|   |   |-- components/        # common, layout, auth, discussions, comments, chat, communities, notifications
|   |   |-- context/           # AuthContext, NotificationContext
|   |   |-- data/              # mockData.js (used only by unimplemented Communities preview)
|   |   |-- layouts/           # AppLayout, AuthLayout
|   |   |-- pages/             # auth, dashboard, discussions, communities, chat, profile
|   |   |-- routes/            # AppRoutes
|   |   |-- services/          # Axios API modules
|   |   |-- sockets/           # Shared Socket.IO client singleton
|   |   '-- utils/             # Pure testable utilities
|   |-- tests/                 # 6 frontend unit test files
|   |-- .env.example
|   |-- vite.config.js         # Manual chunk splitting (vendor + realtime)
|   '-- package.json
|-- server/
|   |-- src/
|   |   |-- config/            # env (Zod 4), cors, database
|   |   |-- controllers/       # HTTP request handlers
|   |   |-- middleware/        # auth, csrf, validate, rateLimit, notFound, error
|   |   |-- models/            # 8 Mongoose 9 models
|   |   |-- routes/            # Versioned /api/v1 routers
|   |   |-- services/          # Domain business logic
|   |   |-- sockets/           # Socket.IO server, cookie auth, presence
|   |   |-- utils/             # AppError, apiResponse, password, tokens
|   |   '-- validators/        # Zod 4 schemas
|   |-- tests/                 # 13 backend unit + HTTP + Socket.IO integration test files
|   |-- app.js
|   |-- server.js
|   |-- .env.example
|   '-- package.json
|-- scripts/
|   |-- seed-discussions.js    # Safe idempotent discussion seed script
|   '-- seed-comments.js       # Safe idempotent comment/reply seed script
|-- docs/                      # Public technical documentation (see docs/README.md)
|-- images/                    # 14 verified screenshots and images/README.md
|-- .gitignore
|-- LICENSE
'-- package.json
```

## Prerequisites

- **Node.js** `>=22.0.0` (verified on `v22.23.2`).
- **npm** bundled with Node.js.
- **MongoDB Atlas** cluster (or reachable MongoDB instance) for running the live server.
- Optional SMTP credentials (such as a Gmail App Password) for real email verification and password recovery delivery.

## Installation and Setup

```bash
git clone <repository-url>
cd "Community Discussion Forum with Real-Time Chat"

npm --prefix server install
npm --prefix client install
```

Copy the environment templates and fill in your local values (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

On Windows PowerShell:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

## Environment Configuration

### Backend (`server/.env`)
- **Server:** `PORT` (`5000`), `NODE_ENV` (`development`), `CLIENT_URL` (`http://localhost:5173`), `API_PREFIX` (`/api/v1`), `JSON_BODY_LIMIT` (`100kb`), `TRUST_PROXY` (`false` by default; set exact hop count behind a reverse proxy).
- **Rate Limits:** `RATE_LIMIT_WINDOW_MS` (`900000`), `RATE_LIMIT_MAX` (`100`), `AUTH_RATE_LIMIT_MAX` (`20`).
- **Database:** `MONGODB_URI` (Atlas SRV URI), `MONGODB_DB_NAME` (`community_forum`), `MONGODB_SERVER_SELECTION_TIMEOUT_MS`, `MONGODB_CONNECT_TIMEOUT_MS`, `MONGODB_MAX_RETRIES`, `MONGODB_RETRY_DELAY_MS`.
- **Auth & Cookies:** `JWT_SECRET` (random secret, at least 32 characters), `JWT_ACCESS_EXPIRES_IN` (`15m`), `JWT_REFRESH_EXPIRES_IN` (`7d`), `ACCESS_COOKIE_NAME`, `REFRESH_COOKIE_NAME`, `CSRF_COOKIE_NAME`, `COOKIE_SAME_SITE` (`lax`), `COOKIE_SECURE` (`false` locally, `true` in production), `COOKIE_DOMAIN`.
- **Email (Optional):** `EMAIL_VERIFICATION_EXPIRES_IN` (`24h`), `PASSWORD_RESET_EXPIRES_IN` (`30m`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`.

### Frontend (`client/.env`)
- `VITE_API_URL` (`http://localhost:5000/api/v1`)
- `VITE_SOCKET_URL` (`http://localhost:5000`)
- `VITE_CSRF_COOKIE_NAME` (`csrf_token`)

See [docs/CONFIGURATION_AND_ENVIRONMENT.md](./docs/CONFIGURATION_AND_ENVIRONMENT.md) for complete reference details.

## Running the Application

Start backend and frontend in separate terminals:

```bash
npm run dev:server
```

```bash
npm run dev:client
```

For production-style backend execution:

```bash
npm run start:server
```

Verify server liveness and database readiness:
- Liveness: `GET http://localhost:5000/api/v1/health` (and backward-compatible `GET /api/health`)
- Readiness: `GET http://localhost:5000/api/v1/health/ready` (`200` when connected, `503 DATABASE_NOT_READY` otherwise)

## Database Seeding

Two safe, deterministic, idempotent seed scripts are provided for local development testing. Both block execution when `NODE_ENV=production`, verify the exact `community_forum` database name, support `--dry-run`, and require explicit interactive confirmation before writing:

```bash
# Preview discussion seed (35 discussions across 7 categories)
npm run seed:discussions -- --dry-run

# Run discussion seed interactively (requires an existing verified author email)
npm run seed:discussions

# Preview comment seed (200 top-level comments + 76 one-level replies)
npm run seed:comments -- --dry-run

# Run comment seed interactively
npm run seed:comments
```

## Testing and Coverage

All tests run using Node.js 22 built-in `node:test` with zero third-party test frameworks and zero live MongoDB Atlas or SMTP dependencies:

```bash
# Run complete backend + frontend suite
npm test

# Run individually
npm run test:server
npm run test:client

# Run with built-in code coverage
npm run test:coverage
```

Latest documented automated results:
- **Backend (`13` test files):** `111/111` passed (`49` suites, including `13` Express HTTP security integration tests and `2` live loopback Socket.IO integration suites)
- **Frontend (`6` test files):** `37/37` passed (`8` suites)
- **Combined:** `148/148` passed (`0` failed, `0` skipped)
- **Line / Branch / Function Coverage:** Backend `90.38%` / `85.14%` / `92.86%`; Frontend `97.98%` / `76.73%` / `96.45%` (tested pure utilities and socket client)

Manual browser verification was completed separately by the project owner across Phases 6 through 10 and is recorded distinctly from automated test results in [docs/TESTING_REPORTS.md](./docs/TESTING_REPORTS.md).

## Production Build

```bash
npm run build:client
```

Latest documented Vite 6 production build output (`client/vite.config.js` with `manualChunks` separating `vendor` and `realtime`):
- `196` modules transformed, `0` warnings
- `dist/assets/index-*.js` (`347.15 kB`), `realtime-*.js` (`102.21 kB`), `vendor-*.js` (`52.82 kB`), `ChatPage-*.js` (`24.62 kB`), `index-*.css` (`36.62 kB`)

## Continuous Integration

The repository includes a single minimal GitHub Actions workflow at [`.github/workflows/ci.yml`](./.github/workflows/ci.yml). On pushes to `main` and pull requests targeting `main`, it:
1. Installs backend and frontend dependencies cleanly via `npm ci`.
2. Runs the full isolated test suite (`npm test`).
3. Builds the frontend production bundle (`npm run build:client`).
4. Runs `npm audit --audit-level=high` for both `server/` and `client/`.

No Atlas or SMTP secrets are required by CI, and no automatic deployment is configured.

## Technical Documentation

Start at [docs/README.md](./docs/README.md) for the complete index of all 16 public technical documents, covering architecture, workflows, database design, API endpoints, authentication, chat, notifications, security, testing reports, known issues, and the full execution log.

## Known Limitations

- **Communities Preview (`P9-01`):** `CommunitiesPage` and `CommunityDetailPage` still render local mock data; backend community CRUD routes are not mounted yet.
- **Single-Server Presence (`P8-02`):** In-memory presence tracking supports a single Node.js instance. Horizontal scaling requires a shared adapter/store (such as Redis Pub/Sub).
- **No React DOM Component Tests (`P8-03`):** Frontend automated tests cover pure utilities and socket lifecycle logic without a DOM testing library.
- **Comment Deletion Atomicity (`P7-01`):** Comment soft deletion and `Discussion.commentCount` decrement run as two atomic writes rather than one transaction.
- **Minor Chat Preview Nuances (`P8-04`, `P8-05`):** A sender's secondary browser tab that has not joined the active conversation room may not receive live edit/delete preview updates until refresh; per-conversation `unreadCount` may include unread soft-deleted messages until opened (dashboard `stats.unreadMessages` excludes deleted messages).
- **Manual Verification Scope (`P6-01` and Phase 8 note):** Cross-account browser authorization on discussions and immediate live chat unlock after email verification were covered by automated tests rather than manual multi-account Gmail verification.

See [docs/DEBUGGING_AND_KNOWN_ISSUES.md](./docs/DEBUGGING_AND_KNOWN_ISSUES.md) for full details.

## Future Improvements

- Mount full backend Communities CRUD and membership APIs.
- Implement discussion and comment like/unlike endpoints and UI persistence.
- Add Redis-backed Socket.IO adapter (`@socket.io/redis-adapter`), distributed presence, and Redis rate-limit store for horizontal scaling.
- Wrap comment soft deletion and `commentCount` decrement in a MongoDB transaction.
- Add optional React component DOM tests and live deployment configuration.

## License

This project is licensed under the **MIT License**. See [LICENSE](./LICENSE) for details.

## Author

**Akash Das**

Full-Stack Developer
