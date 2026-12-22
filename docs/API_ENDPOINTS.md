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
*Pending implementation.*

### 2.3 Discussion Routes
*Pending implementation.*

### 2.4 Comment & Reply Routes
*Pending implementation.*

### 2.5 Conversation & Message Routes
*Pending implementation.*

### 2.6 Notification Routes
*Pending implementation.*
