# Modules and Components

> **Document Status:** Active (Phase 2 — Task 1: Design System, Reusable Components & Layout Foundation)
> **Last Updated:** 2026-12-18

---

## 1. Backend Modules

| Module / File | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| Express App Bootstrap | `server/app.js` | Configures `helmet`, `cors`, `express.json()`, and `GET /api/health` | Implemented |
| Server Entry Point | `server/server.js` | Loads `dotenv` and starts HTTP listener on `PORT` (default `5000`) | Implemented |
| Domain Directories | `server/src/{config,controllers,middleware,models,routes,services,sockets,validators,utils}` | Reserved modular folders for Phases 3–8 | Scaffolded |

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
| `Sidebar` | `client/src/components/layout/Sidebar.jsx` | Fixed desktop sidebar + mobile slide-over drawer with main navigation & CTA | Implemented |
| `Topbar` | `client/src/components/layout/Topbar.jsx` | Sticky glassmorphic top bar with search, chat link, notifications & user menu | Implemented |
| `AppLayout` | `client/src/layouts/AppLayout.jsx` | Shared authenticated-area shell wrapping `Sidebar`, `Topbar`, and `<Outlet />` | Implemented |
| `AuthLayout` | `client/src/layouts/AuthLayout.jsx` | Standalone centered card layout for `/login` and `/register` | Implemented |

### 2.3 Routing & Page Shells (`client/src/routes/` & `client/src/pages/`)
| File | Route | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| `AppRoutes` | `*` | Configures `AuthLayout` routes, `AppLayout` routes, default `/`, and `*` 404 | Implemented |
| `LoginPage` / `RegisterPage` | `/login`, `/register` | Minimal auth route shells (full UI in Task 2) | Shell Only |
| `DashboardPage` | `/dashboard` | Minimal Bento dashboard route shell (full UI in Task 2) | Shell Only |
| `DiscussionsPage` / `DiscussionDetailPage` / `CreateDiscussionPage` | `/discussions`, `/discussions/:id`, `/discussions/create` | Minimal discussion route shells (full UI in Task 2) | Shell Only |
| `CommunitiesPage` / `CommunityDetailPage` | `/communities`, `/communities/:id` | Minimal community route shells (full UI in Task 2) | Shell Only |
| `ChatPage` | `/chat` | Minimal real-time chat route shell (full UI in Task 2) | Shell Only |
| `ProfilePage` | `/profile` | Minimal profile route shell (full UI in Task 2) | Shell Only |
| `NotFoundPage` | `*` | 404 fallback page with link back to `/dashboard` | Implemented |

---

## 3. Shared Utilities & Design System

- `client/src/utils/cn.js`: Lightweight className concatenation helper.
- `client/src/index.css`: Tailwind CSS v4 `@theme` design tokens (Primary `#4F46E5`, Accent `#6366F1`, Ink `#0F172A`, Muted `#64748B`, Canvas `#F8FAFC`, Surface `#FFFFFF`, Border `#E2E8F0`, Success `#16A34A`), Inter font stack, accessible focus-visible outlines, `.surface-card`, `.surface-glass`, and `.bento-grid`.
