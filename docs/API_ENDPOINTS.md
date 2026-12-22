# API Endpoints

> **Document Status:** Active (Phase 3 — Task 1: Versioned API Prefix & Health Routes)
> **Last Updated:** 2026-12-21

---

## 1. API Conventions

- **Base Path:** `/api/v1` (with backward-compatible `/api/health` alias)
- **Content-Type:** `application/json` (request body limit configured via `JSON_BODY_LIMIT`, default `100kb`)
- **Standard Success Envelope:** `{ "success": true, "data": ... }` (via `sendSuccess`)
- **Authentication Header / Cookie:** *Reserved for Phase 5*
- **Standard Error Format:** `{ "success": false, "error": { "code": "...", "message": "...", "details?": [...], "stack?": "..." } }` (`details` on `VALIDATION_ERROR` and `stack` are omitted in `production`)

---

## 2. Endpoint Registry

### 2.1 Health & System Routes
| Method | Path | Handler | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | `health.controller.js` (`getHealth`) | Returns server status, environment, uptimeSeconds, and timestamp | Implemented |
| `GET` | `/api/health` | `health.controller.js` (`getHealth`) | Backward-compatible alias for `/api/v1/health` | Implemented |

### 2.2 Authentication & User Routes
| Method | Path | Middleware | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | `authRateLimiter`, `validate(registerSchema)` | Register new user account | Implemented |
| `POST` | `/api/v1/auth/login` | `authRateLimiter`, `validate(loginSchema)` | Authenticate user and set auth + CSRF cookies | Implemented |
| `POST` | `/api/v1/auth/refresh` | `authRateLimiter`, `requireCsrf` | Rotate refresh token & reissue cookies (reuse detection) | Implemented |
| `POST` | `/api/v1/auth/logout` | `requireCsrf` | Revoke current session and clear cookies | Implemented |
| `POST` | `/api/v1/auth/logout-all` | `requireAuth`, `requireCsrf` | Revoke all active sessions for current user | Implemented |
| `GET` | `/api/v1/auth/me` | `requireAuth` | Return sanitized authenticated user | Implemented |

### 2.3 Discussion Routes
*Pending implementation.*

### 2.4 Comment & Reply Routes
*Pending implementation.*

### 2.5 Conversation & Message Routes
*Pending implementation.*

### 2.6 Notification Routes
*Pending implementation.*
