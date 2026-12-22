# Modules and Components

> **Document Status:** Active (Phase 9 — Real-Data Dashboard & Navigation Polish Implemented)
> **Last Updated:** 2026-12-22

---

## 1. Backend Modules

| Module / File | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| Environment Config | `server/src/config/env.js` | Loads `dotenv` first and exports centralized `env` settings (`port`, `nodeEnv`, `clientUrl`, `apiPrefix`, `jsonLimit`, etc.) | Implemented |
| CORS Config | `server/src/config/cors.js` | Centralizes `corsOptions` using `env.clientUrl` with `credentials: true` | Implemented |
| Database Config | `server/src/config/database.js` | Manages Mongoose 9 connection lifecycle, bounded retries, credential redaction, and `getDatabaseStatus()` | Implemented |
| Mongoose Models | `server/src/models/{User,Community,Discussion,Comment,Message,Notification,Session}.model.js` + `index.js` | Initial schemas, ObjectId refs, validation rules, `passwordHash`/`refreshTokenHash` `select: false`, and indexes | Implemented |
| Auth Utilities | `server/src/utils/{password,tokens}.js` | `bcryptjs` (12 rounds), JWT sign/verify, SHA-256 refresh hashing, cookie helpers, and `sanitizeUser` | Implemented (Phase 5 Task 1) |
| Auth Validators | `server/src/validators/auth.validators.js` | Zod 4 `registerSchema` (reserved usernames, 8–72 byte password) and `loginSchema` | Implemented (Phase 5 Task 1) |
| Auth & CSRF Middleware | `server/src/middleware/{auth,csrf}.middleware.js` | `requireAuth` (checks active session & user), `requireRole`, and timing-safe double-submit `requireCsrf` | Implemented (Phase 5 Task 1) |
| Auth Service / Controller / Routes | `server/src/{services,controllers,routes}/auth.*.js` | `/api/v1/auth` register, login, atomic refresh rotation & reuse detection, logout, logout-all, and `/me` | Implemented (Phase 5 Task 1) |
| Discussion Validators | `server/src/validators/discussion.validators.js` | Zod 4 schemas for discussion ObjectIds, create/update payloads, and list query parameters | Implemented (Phase 6 Task 1) |
| Discussion Service / Controller / Routes | `server/src/{services,controllers,routes}/discussion.*.js` | `/api/v1/discussions` CRUD, soft delete, search/filter/sort/pagination, ownership & role authorization, and public author serialization | Implemented (Phase 6 Task 1) |
| Comment Validators / Service / Controller / Routes | `server/src/{validators,services,controllers,routes}/comment.*.js` | `/api/v1/discussions/:discussionId/comments` create, 1-level replies, paginated listing, author-only edit (`PATCH`), author/mod/admin soft delete (`DELETE`), deleted-parent placeholders, and atomic `commentCount` updates | Implemented (Phase 7 Tasks 1 & 3) |
| Chat Validators / Service / Controller / Routes | `server/src/{validators,services,controllers,routes}/chat.*.js` | `/api/v1/conversations` REST endpoints (`GET`, `POST` initiate, metadata, messages), canonical 1:1 conversation auth, message persistence, idempotency, delivery/read receipts | Implemented (Phase 8 Tasks 1 & 3) |
| User Discovery Validators / Service / Controller / Routes | `server/src/{validators,services,controllers,routes}/user.*.js` | `/api/v1/users` paginated member discovery with escaped regex search, public-only serialization, and live online status | Implemented (Phase 8 Task 3) |
| Socket.IO Server / Auth / Presence | `server/src/sockets/{index,auth.middleware,presence}.js` | Singleton Socket.IO server attached to HTTP server, HttpOnly-cookie handshake auth, multi-tab in-memory presence, typing throttle, rate limiting, and real-time events | Implemented (Phase 8 Task 1) |
| Dashboard Service / Controller / Routes | `server/src/{services,controllers,routes}/dashboard.*.js` | `GET /api/v1/dashboard` authenticated summary aggregating scoped counts, recent/top discussions, recent active-thread comments, and top 3 conversations with redacted previews | Implemented (Phase 9) |
| Notification Validators / Service / Controller / Routes | `server/src/{validators,services,controllers,routes}/notification.*.js` | `/api/v1/notifications` REST API, non-blocking comment/reply trigger creation, atomic mark-as-read/mark-all-read, sanitized actor serialization, and `user:<recipientId>` Socket.IO events | Implemented (Phase 10 Task 2 — Backend) |
| API Response Utility | `server/src/utils/apiResponse.js` | Provides `sendSuccess` helper for consistent `{ success: true, data }` JSON responses | Implemented |
| Application Error Class | `server/src/utils/AppError.js` | Operational error class carrying `statusCode`, `code`, and optional `details` | Implemented |
| Validation Middleware | `server/src/middleware/validate.middleware.js` | Reusable Zod 4 `safeParseAsync` middleware for `params`, `query`, and `body` | Implemented |
| Rate Limit Middleware | `server/src/middleware/rateLimit.middleware.js` | Configures `apiRateLimiter` (active on `/api/v1`) and `authRateLimiter` (reserved for Phase 5) | Implemented |
| Not-Found Middleware | `server/src/middleware/notFound.middleware.js` | Forwards unmatched routes as `404 ROUTE_NOT_FOUND` `AppError` | Implemented |
| Error Handler Middleware | `server/src/middleware/error.middleware.js` | Centralized handler for `AppError`, malformed JSON (`400`), oversized payloads (`413`), and `500` errors | Implemented |
| Common Validators | `server/src/validators/common.validators.js` | Reusable Zod 4 schemas (`paginationQuerySchema`, `idParamSchema`) | Implemented |
| Health Service | `server/src/services/health.service.js` | Computes runtime health payload (`status`, `service`, `environment`, `uptimeSeconds`, `timestamp`) | Implemented |
| Health Controller | `server/src/controllers/health.controller.js` | Handles HTTP health requests via `health.service.js` and `sendSuccess` | Implemented |
| Health Router | `server/src/routes/health.routes.js` | Defines `GET /` route for health checks | Implemented |
| API v1 Router | `server/src/routes/index.js` | Centralized `/api/v1` router mounting `/health` and reserving future domain prefixes | Implemented |
| Express App Bootstrap | `server/app.js` | Configures `helmet`, `cors`, `express.json`/`urlencoded` limits, `/api/health`, and `/api/v1` | Implemented |
| Server Entry Point | `server/server.js` | Creates `http.createServer(app)`, starts listener on `env.port`, and handles `SIGTERM`/`SIGINT` shutdown | Implemented |
| Reserved Directories | `server/src/{middleware,models,sockets,validators}` | Scaffolded folders for Phase 3 Task 2 and Phases 4–8 | Scaffolded |

---

## 2. Frontend Components, Layouts & Routing

### 2.1 Reusable Common UI Components (`client/src/components/common/`)
| Component | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| `Button` | `client/src/components/common/Button.jsx` | Variants (`primary`, `secondary`, `ghost`, `danger`), sizes, loading spinner | Implemented |
| `Input` | `client/src/components/common/Input.jsx` | Accessible labeled text input with hint and error states | Implemented |
| `Textarea` | `client/src/components/common/Textarea.jsx` | Accessible labeled multi-line input with hint and error states | Implemented |
| `Card` | `client/src/components/common/Card.jsx` | Flat Design 2.0 surface container with optional `hoverable` and `glass` modes | Implemented |
| `Avatar` | `client/src/components/common/Avatar.jsx` | Image or initials avatar with optional online status dot | Implemented |
| `Badge` | `client/src/components/common/Badge.jsx` | Category and status pill (`neutral`, `primary`, `accent`, `success`, `warning`) | Implemented |
| `Modal` | `client/src/components/common/Modal.jsx` | Accessible dialog with Escape/backdrop close and glass overlay | Implemented |
| `Dropdown` | `client/src/components/common/Dropdown.jsx` | Keyboard-accessible menu dropdown with outside-click and Escape close | Implemented |
| `SearchField` | `client/src/components/common/SearchField.jsx` | Search input with icon and optional clear button | Implemented |
| `LoadingIndicator` | `client/src/components/common/LoadingIndicator.jsx` | Status spinner with `aria-live="polite"` | Implemented |
| `EmptyState` | `client/src/components/common/EmptyState.jsx` | Empty collection card with icon, message, and action slot | Implemented |
| `ErrorState` | `client/src/components/common/ErrorState.jsx` | Alert card with message and optional retry button | Implemented |
| `PageHeader` | `client/src/components/common/PageHeader.jsx` | Swiss-style page title, eyebrow, description, and action slot | Implemented |
| `SectionHeader` | `client/src/components/common/SectionHeader.jsx` | Section heading with optional count badge and action slot | Implemented |
| Barrel Export | `client/src/components/common/index.js` | Re-exports all common UI components | Implemented |

### 2.2 Application Layout & Navigation (`client/src/components/layout/` & `client/src/layouts/`)
| Component / Layout | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| `Sidebar` | `client/src/components/layout/Sidebar.jsx` | Fixed desktop sidebar + mobile slide-over drawer (`Escape` close) with main navigation, CTA & live user verification status | Implemented (Phase 9 Polished) |
| `Topbar` | `client/src/components/layout/Topbar.jsx` | Sticky glassmorphic top bar with discussion search, chat link, live `NotificationDropdown` & user menu | Implemented (Phase 10 Task 3) |
| `AppLayout` | `client/src/layouts/AppLayout.jsx` | Shared authenticated-area shell wrapping `Sidebar`, `Topbar`, and `<Outlet />` | Implemented |
| `AuthLayout` | `client/src/layouts/AuthLayout.jsx` | Standalone centered card layout for `/login` and `/register` | Implemented |

### 2.3 Feature Components (`client/src/components/{discussions,comments,communities,chat}/`)
| Component | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| `DiscussionCard` | `client/src/components/discussions/DiscussionCard.jsx` | Discussion summary card with author, category, tags, comment count, and client-side like toggle | Implemented (Mock Data) |
| `CommentItem` | `client/src/components/comments/CommentItem.jsx` | Renders live top-level comment, inline 1-level reply composer, and nested replies with deleted-author fallback | Implemented (Phase 7 Task 2) |
| `CommentsSection` | `client/src/components/comments/CommentsSection.jsx` | Loads/paginates/sorts comments, hosts comment composer with email-verification banner, handles replies and loading/error/empty states | Implemented (Phase 7 Task 2) |
| `CommunityCard` | `client/src/components/communities/CommunityCard.jsx` | Community discovery card with gradient header, member count, and client-side Join/Leave toggle | Implemented (Mock Data) |
| `ConversationList` | `client/src/components/chat/ConversationList.jsx` | Searchable live conversation list with peer presence indicators, last message, unread badges, and loading/error/empty states | Implemented (Phase 8 Task 2) |
| `ChatWindow` | `client/src/components/chat/ChatWindow.jsx` | Active conversation header, connection badge, typing indicator, delivery/read/retry statuses, earlier-messages pagination, inline edit, delete confirmation & composer | Implemented (Phase 8 Enhanced) |
| `DashboardPage` | `client/src/pages/dashboard/DashboardPage.jsx` | Live Bento Grid dashboard consuming `GET /api/v1/dashboard` (`dashboardService.js`, `dashboardUtils.js`) with skeletons, error retry, empty states, real stats, recent/top discussions, comment activity & conversations | Implemented (Phase 9) |
| `NotificationContext` / `NotificationDropdown` | `client/src/context/NotificationContext.jsx`, `client/src/components/notifications/NotificationDropdown.jsx` | Authenticated shared Socket.IO lifecycle owner, real-time notification state, optimistic mark-read/mark-all-read, and Topbar bell dropdown with unread badge | Implemented (Phase 10 Task 3) |
| `NewConversationModal` | `client/src/components/chat/NewConversationModal.jsx` | Debounced member-discovery dialog (`GET /api/v1/users`) initiating canonical 1:1 conversations (`POST /api/v1/conversations`) | Implemented (Phase 8 Task 3) |

### 2.4 Routing, Pages & Mock Data (`client/src/routes/`, `client/src/pages/`, `client/src/data/`)
| File | Route | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| `AppRoutes` | `*` | Configures `AuthLayout` routes, `AppLayout` routes, default `/`, and `*` 404 | Implemented |
| `LoginPage` / `RegisterPage` | `/login`, `/register` | Form validation, show/hide password toggle, UI-only feedback (real auth in Phase 5) | Implemented (UI-Only) |
| `DashboardPage` | `/dashboard` | Bento summary stats, trending/recent discussions, popular communities, activity preview | Implemented (Mock Data) |
| `DiscussionsPage` | `/discussions` | Real backend discussion list (`GET /api/v1/discussions`), debounced search, category filter, sort, pagination, loading/error/empty states | Implemented (Phase 6 Task 2) |
| `CreateDiscussionPage` | `/discussions/create` | Real discussion composer (`POST /api/v1/discussions`), email-verification banner, validation matching backend Zod rules, field-error mapping | Implemented (Phase 6 Task 2) |
| `DiscussionDetailPage` | `/discussions/:id` | Real discussion detail (`GET /api/v1/discussions/:id`), 404/error states, author/moderator/admin Edit & Delete modals (`PATCH`/`DELETE`) | Implemented (Phase 6 Task 2) |
| `CommunitiesPage` | `/communities` | Community search, Bento grid, client-side Join/Leave toggles | Implemented (Mock Data) |
| `CommunityDetailPage` | `/communities/:id` | Route lookup, Not Found fallback, header, client-side Join/Leave, community discussions | Implemented (Mock Data) |
| `ChatPage` | `/chat` | Responsive desktop split / mobile list-detail chat interface with temporary local messages | Implemented (UI Preview) |
| `ProfilePage` | `/profile` | User profile, activity stats, authored discussions/comments, client-side Edit Profile modal | Implemented (UI-Only) |
| `NotFoundPage` | `*` | 404 fallback page with link back to `/dashboard` | Implemented |
| `mockData.js` | — | Centralized datasets (`MOCK_USERS`, `MOCK_DISCUSSIONS`, `MOCK_COMMENTS`, `MOCK_COMMUNITIES`, `MOCK_CONVERSATIONS`, `MOCK_MESSAGES`, `MOCK_NOTIFICATIONS`) and lookup helpers | Implemented |

---

## 3. Shared Utilities & Design System

- `client/src/utils/cn.js`: Lightweight className concatenation helper.
- `client/src/utils/validation.js`: Shared email validation helper (`isValidEmail`) used by `LoginPage` and `RegisterPage`.
- `client/src/services/api.js`: Centralized Axios client with `withCredentials: true`, automatic `X-CSRF-Token` header attachment, and single-flight `401` refresh queue.
- `client/src/services/authService.js`: Typed/clean API wrappers for `/auth/{register,login,refresh,logout,logout-all,me}` and `extractApiError`.
- `client/src/services/discussionService.js`: API client wrappers for `/discussions` (`list`, `getById`, `create`, `update`, `delete`) with `AbortController` support and `formatDiscussionError`.
- `client/src/utils/discussionUtils.js`: Shared discussion categories/sorts/limits, `parseDiscussionTags`, `validateDiscussionForm`, `canManageDiscussion`, and `buildListDiscussionsParams`.
- `client/src/services/commentService.js`: API client wrappers for `/discussions/:discussionId/comments` (`list`, `create`, `reply`) with `AbortController` support and `formatCommentError`.
- `client/src/utils/commentUtils.js`: Shared comment/reply validation (`1–2000` chars), query param builder, safe author resolution, deduplicated pagination append, and immutable reply attachment.
- `client/src/services/chatService.js` & `client/src/utils/chatUtils.js`: REST wrappers for `/conversations`, message merging/dedup, non-regressing status transitions, presence, and unread counters.
- `client/src/sockets/socketClient.js`: Singleton `socket.io-client` manager (`withCredentials: true`, cookie auth, clean disconnect).
- `client/src/context/AuthContext.jsx`: Centralized authentication state, session restoration (`GET /auth/me`), and `BroadcastChannel` cross-tab logout sync.
- `client/src/components/auth/{ProtectedRoute,GuestRoute}.jsx`: Route guards redirecting unauthenticated/authenticated users appropriately with loading states.
- `client/src/index.css`: Tailwind CSS v4 `@theme` design tokens (Primary `#4F46E5`, Accent `#6366F1`, Ink `#0F172A`, Muted `#64748B`, Canvas `#F8FAFC`, Surface `#FFFFFF`, Border `#E2E8F0`, Success `#16A34A`), Inter font stack, accessible focus-visible outlines, `.surface-card`, `.surface-glass`, and `.bento-grid`.
