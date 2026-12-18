# Discussion and Comment Systems

> **Document Status:** Initialized (Pre-Implementation)
> **Last Updated:** 2026-12-18

---

## 1. Discussion System

### 1.1 Frontend UI & Mock Interactions (Phase 2)
- **Feed (`/discussions`):** Renders `DiscussionCard` items from `MOCK_DISCUSSIONS` (`client/src/data/mockData.js`) with client-side search, category filtering, sorting (`newest`, `oldest`, `popular`), load-more pagination (`PAGE_SIZE = 4`), and client-side like toggles.
- **Composer (`/discussions/create`):** Validates title (10–120 chars), category, content (20–2000 chars), and optional comma-separated tags, rendering a **local UI preview only** (not persisted).
- **Detail View (`/discussions/:id`):** Looks up the mock discussion by route ID (with Not Found fallback), supports client-side like toggling, and lists related discussions.
- **Backend Persistence (Creation, Editing, Deletion):** *Reserved for Phase 6.*

---

## 2. Comment and Reply System

### 2.1 Frontend UI & Mock Interactions (Phase 2)
- `CommentItem` (`client/src/components/comments/CommentItem.jsx`) renders top-level comments and nested replies from `MOCK_COMMENTS`.
- `DiscussionDetailPage` includes a local-only comment composer with empty-submission validation that appends temporary comments to component state.
- **Backend Persistence, Editing, Deletion & Reactions:** *Reserved for Phase 7.*
