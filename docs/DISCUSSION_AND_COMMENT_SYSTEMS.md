# Discussion and Comment Systems

> **Document Status:** Active (Phase 6 — Discussion CRUD Implemented; Comments Deferred to Phase 7)
> **Last Updated:** 2026-12-22

---

## 1. Discussion System

### 1.1 Frontend UI & Mock Interactions (Phase 2)
- **Feed (`/discussions`):** Renders `DiscussionCard` items from `MOCK_DISCUSSIONS` (`client/src/data/mockData.js`) with client-side search, category filtering, sorting (`newest`, `oldest`, `popular`), load-more pagination (`PAGE_SIZE = 4`), and client-side like toggles.
- **Composer (`/discussions/create`):** Validates title (10–120 chars), category, content (20–2000 chars), and optional comma-separated tags, rendering a **local UI preview only** (not persisted).
- **Detail View (`/discussions/:id`):** Looks up the mock discussion by route ID (with Not Found fallback), supports client-side like toggling, and lists related discussions.
- **Backend Persistence (Creation, Editing, Deletion) — Implemented (Phase 6 Task 1):**
  - **Validators:** `server/src/validators/discussion.validators.js` validates ObjectIds, title (`10–120` chars), content (`20–10000` chars), optional nullable `community` (preserving omitted `undefined` on partial `PATCH` updates), `category` (`COMMUNITY_CATEGORIES`), deduplicated lowercase `tags` (max `5`, each max `30` chars), and list query parameters (`page`, `limit` max `50`, `q`, `community`, `category`, `author`, `tag`, `sort`).
  - **Service:** `server/src/services/discussion.service.js` implements `createDiscussion`, `getDiscussionById`, `listDiscussions`, `updateDiscussion`, and `deleteDiscussion` using soft deletes (`isDeleted: true`), allowlisted sorting (`newest`, `oldest`, `popular`, `most_commented`), MongoDB `$text` search over the existing text index, `sanitizePublicUser` author serialization (with `Deleted User` fallback), and `isLikedByCurrentUser` without exposing raw `likes` arrays.
  - **Controller & Routes:** `server/src/controllers/discussion.controller.js` and `server/src/routes/discussion.routes.js` mounted at `/api/v1/discussions`. All routes require `requireAuth`; write routes (`POST`, `PATCH`, `DELETE`) also enforce `requireCsrf` and `requireVerifiedEmail`; updates/deletes enforce author ownership or elevated role (`moderator`, `admin`).
  - **Frontend API Integration — Implemented (Phase 6 Task 2):**
    - `client/src/services/discussionService.js` integrates with `/api/v1/discussions` via the shared Axios client (`withCredentials`, CSRF header, single-flight refresh) and supports request cancellation via `AbortController`.
    - `client/src/utils/discussionUtils.js` mirrors backend validation rules (`title` 10–120, `content` 20–10000, max 5 tags of max 30 chars), permission checks (`canManageDiscussion`), and query param builders.
    - `DiscussionsPage.jsx` uses real backend pagination, debounced search (`300ms`), category filtering, sorting (`newest`, `oldest`, `popular`, `most_commented`), `AbortController` + request-sequence guards, and loading/error/retry/empty states.
    - `CreateDiscussionPage.jsx` enforces email-verification UX (`user.emailVerified` warning + `/verify-email` link), validates inputs, maps server `VALIDATION_ERROR` field errors, and navigates to `/discussions/:id` on creation.
    - `DiscussionDetailPage.jsx` fetches live details, renders `Deleted User` fallback safely, and provides author/moderator/admin-aware Edit and Delete confirmation modals (`PATCH`/`DELETE`). Comments and reactions remain deferred to Phase 7.
    - `DiscussionCard.jsx` supports both live API discussion objects and legacy mock items so unmigrated views (`CommunityDetailPage`) continue working cleanly.
- **Safe Idempotent Seed Script (`scripts/seed-discussions.js`, Phase 6 Task 4A):**
  - **Command:** `npm run seed:discussions -- [--dry-run] [--author <email>] [--yes] [--help]`
  - **Dataset:** **35** realistic discussions (`5` per category across all `7` `COMMUNITY_CATEGORIES`: `Architecture`, `Frontend`, `Backend`, `Real-Time`, `Database`, `Security`, `General`), staggered creation dates (`1–58` days ago), varied `likeCount`/`commentCount`, searchable keywords, and valid tags (`2–4` lowercase tags). `community` is `null` (no dangling references); `likes` is `[]` (no fabricated user IDs).
  - **Idempotency & Non-Destructive Safety:** Generates deterministic 24-hex ObjectIds via SHA-256 (`community-forum:seed:discussion:v1:<seedKey>`) — zero schema changes, zero reliance on titles, and no `deleteMany`/`deleteOne`/`drop`/`dropDatabase`/`replaceOne` calls. Already-existing seeded `_id`s are skipped; manually created discussions (even with matching titles) and user accounts are never modified or deleted.
  - **Safeguards:** Reuses existing `server/src/config/{env,database}.js` and Mongoose `Discussion`/`User` models; refuses `NODE_ENV=production`, invalid/missing `MONGODB_URI`, or any database other than `community_forum`; verifies connected `connection.name`; requires an existing, active, email-verified author; requires interactive `SEED` confirmation unless `--yes` is passed; always disconnects in `finally`.
  - **Execution & Manual Verification Status (2026-12-22):** User-reported dry-run previewed **35** missing records with zero writes; live seed created **35**, skipped **0**, failed **0**. User manually verified creation, refresh persistence, listing/navigation, search, category filtering, sorting, pagination (**36** total discussions across **4** pages), editing, soft deletion (`404` URL), unverified-account write restriction, desktop/mobile layouts, and zero reported browser console errors. Cross-account manual browser authorization was **not** performed (only one verified account available); backend authorization tests (**14/14**) and frontend permission tests (**5/5**) passed.

---

## 2. Comment and Reply System

### 2.1 Frontend UI & Mock Interactions (Phase 2)
- `CommentItem` (`client/src/components/comments/CommentItem.jsx`) renders top-level comments and nested replies from `MOCK_COMMENTS`.
- `DiscussionDetailPage` includes a local-only comment composer with empty-submission validation that appends temporary comments to component state.
- **Backend Persistence, Editing, Deletion & Reactions:** *Reserved for Phase 7.*
