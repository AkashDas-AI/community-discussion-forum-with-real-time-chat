# Discussion and Comment Systems

> **Document Status:** Initialized (Pre-Implementation)
> **Last Updated:** 2026-12-18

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
  - **Frontend API Integration:** *Reserved for Phase 6 Task 2.*

---

## 2. Comment and Reply System

### 2.1 Frontend UI & Mock Interactions (Phase 2)
- `CommentItem` (`client/src/components/comments/CommentItem.jsx`) renders top-level comments and nested replies from `MOCK_COMMENTS`.
- `DiscussionDetailPage` includes a local-only comment composer with empty-submission validation that appends temporary comments to component state.
- **Backend Persistence, Editing, Deletion & Reactions:** *Reserved for Phase 7.*
