# Discussion and Comment Systems

> **Document Status:** Active (Phase 7 — Discussions, Comments & Replies Implemented)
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
- **Backend Persistence, Comments & Replies — Implemented (Phase 7 Task 1):**
  - **Validators:** `server/src/validators/comment.validators.js` reuses `objectIdSchema` and validates `content` (trimmed, `1–2000` chars), `:discussionId` / `:commentId` params, and list queries (`page`, `limit` `1–50` default `20`, `sort` `oldest`/`newest` default `oldest`).
  - **Service:** `server/src/services/comment.service.js` implements `createComment`, `createReply`, and `listComments` using the existing `Comment` model and compound index `{ discussion: 1, parentComment: 1, createdAt: 1 }`. Enforces **1-level reply depth** (`parentComment` must be `null`, rejecting deeper replies with `400 NESTED_REPLY_NOT_ALLOWED`), prevents cross-discussion parent references (`400 INVALID_PARENT_COMMENT`), atomically increments `Discussion.commentCount` (soft-deleting orphaned comments if the discussion is deleted concurrently), excludes soft-deleted records, and serializes authors via `sanitizePublicUser` with `Deleted User` fallback.
  - **Controller & Routes:** `server/src/controllers/comment.controller.js` and `server/src/routes/comment.routes.js` (`mergeParams: true`) mounted at `/api/v1/discussions/:discussionId/comments`.
  - **Frontend Integration — Implemented (Phase 7 Task 2):**
    - `client/src/utils/commentUtils.js` provides validation (`1–2000` chars), safe query params, deleted-author resolution, deduplicated pagination append, sort-aware comment insertion, and immutable reply attachment.
    - `client/src/services/commentService.js` integrates `GET/POST /discussions/:discussionId/comments` and `POST /discussions/:discussionId/comments/:commentId/replies` via the shared Axios client with `AbortController` support.
    - `CommentItem.jsx` renders live top-level comments with inline reply composer (`Cancel`/`Post Reply`, character counter, duplicate-submit guard) and visually distinct 1-level replies (no reply button on replies).
    - `CommentsSection.jsx` mounted inside `DiscussionDetailPage.jsx` handles sorting (`Oldest First`/`Newest First`), load-more pagination, email-verification warning banner linking to `/verify-email`, loading/empty/error/retry states, stale-request cancellation, and route-change state resets.
  - **Comment & Reply Editing / Soft Deletion — Implemented (Phase 7 Task 3):**
    - `PATCH /api/v1/discussions/:discussionId/comments/:commentId` allows **author-only** edits (`1–2000` trimmed chars), sets `editedAt`, rejects cross-discussion mismatches (`400 COMMENT_DISCUSSION_MISMATCH`), uses atomic `findOneAndUpdate({ isDeleted: false, author: user.id })`, and never changes `commentCount` or immutable metadata (`author`, `discussion`, `parentComment`, `likes`, `isDeleted`).
    - `DELETE /api/v1/discussions/:discussionId/comments/:commentId` allows **author, moderator, or admin** soft deletion (`isDeleted: true`), decrements `Discussion.commentCount` (floored at `0`) **exactly once** only when atomic `isDeleted: false -> true` succeeds, and never cascade-deletes replies.
    - When listing comments, deleted top-level comments **with active replies** render as safe placeholders (`[This comment has been deleted]`, `Deleted User`, original content/author stripped) with visible active replies preserved; childless deleted comments and deleted replies are hidden.
    - Frontend integrates inline editing (`Save`/`Cancel`, `1–2000` chars, `Edited` indicator) and confirmation `Modal` deletion for both top-level comments and replies.
  - **Limitation:** Decrementing `Discussion.commentCount` runs right after the atomic `Comment.findOneAndUpdate` soft delete rather than inside a multi-document transaction (`P7-01`).
  - **Safe Idempotent Comment Seed & Count Normalization (`scripts/seed-comments.js`):**
    - **Command:** `npm run seed:comments -- [--dry-run] [--author <email>] [--yes] [--help]`
    - **Target Scope (36 discussions max):** Specifically targets the manual testing discussion titled `Testing Phase 6 Discussion CRUD - Updated` (`25` top-level comments + `6` 1-level replies) and the `35` deterministically seeded discussions (`5` category-tailored top-level comments + `2` 1-level replies each = `175` + `70`), totaling **200 top-level comments + 76 replies (276 documents)**.
    - **Idempotency & Preservation:** Uses deterministic SHA-256 24-hex ObjectIds (`community-forum:seed:comment:v1:<seedKey>`). Preserves existing manual comments/replies and never executes destructive operations (`deleteMany`, `deleteOne`, `drop`, `dropDatabase`, `replaceOne`).
    - **Count Normalization:** For targeted discussions only, recalculates `Discussion.commentCount` from actual active (`isDeleted: false`) `Comment` documents (top-level + replies, including preserved manual records) and normalizes `Discussion.likeCount` to `0` (until real likes are implemented in a later phase). Unrelated discussions remain untouched.
    - **Safeguards:** Reuses `validateSeedEnvironment`, `validateAuthor`, `connectDatabase`, and `disconnectDatabase`; blocks `NODE_ENV=production` and non-`community_forum` databases; supports `--dry-run` (zero writes) and interactive `SEED` confirmation (unless `--yes`). **Not yet executed against live MongoDB Atlas.**
  - **Deferred to Later Tasks:** Comment reactions/likes, notifications, and real-time updates.
