# Security Implementation

> **Document Status:** Active (Phase 8 Task 1A — CSWSH Origin Validation Added)
> **Last Updated:** 2026-12-22

---

## 1. Security Architecture & Controls

*To be populated as security measures are implemented across the stack.*

| Control Area | Implementation Details | Status |
| :--- | :--- | :--- |
| Password Storage | `bcryptjs` (`2.4.3`) with **12 salt rounds** in `password.js`; 8–72 char/byte limit, no silent truncation, `passwordHash` `select: false` | Implemented (Phase 5 Task 1) |
| Token / Session Security | JWT access (`15m`) & refresh (`7d`) in HttpOnly cookies; SHA-256 hashed refresh tokens in `Session` model; atomic rotation & reuse detection revoking `familyId` | Implemented (Phase 5 Task 1) |
| CSRF Protection | Double-submit cookie (`csrf_token` + `X-CSRF-Token`) compared with `crypto.timingSafeEqual` on `refresh`, `logout`, and `logout-all` | Implemented (Phase 5 Task 1) |
| Input Validation & Sanitization | `zod` upgraded to `4.6.7`; `validate()` middleware (`server/src/middleware/validate.middleware.js`) and `common.validators.js` implemented | Implemented (Middleware Ready) |
| Environment Validation | Zod 4 startup schema in `server/src/config/env.js` validates `NODE_ENV`, `PORT`, `CLIENT_URL` (required in production), `API_PREFIX`, `JSON_BODY_LIMIT`, and rate-limit settings | Implemented |
| CORS Policy | `cors` (`2.8.6`) in `server/src/config/cors.js` with `env.clientUrl`, `credentials: true`, explicit methods/headers | Implemented |
| Security Headers (e.g., Helmet) | `helmet` (`8.3.1`) enabled globally in `server/app.js` | Implemented |
| Rate Limiting & Brute-Force Protection | `express-rate-limit` (`7.5.1`) `apiRateLimiter` active on `/api/v1` (100 req/15m); `authRateLimiter` prepared for Phase 5 (20 req/15m, not yet mounted). Client IP resolution follows explicit `TRUST_PROXY` setting (`false` by default, or positive integer hop count). | Implemented (`/api/v1`) |
| Error Information Disclosure | `errorHandler` hides stack traces and internal validation details in `production` | Implemented |
| Socket.IO Auth & Payload Validation | `socket.io` (`4.8.4`) with HttpOnly `access_token` cookie handshake auth, explicit `allowRequest` `Origin` validation against `CLIENT_URL` (rejecting untrusted & missing origins to prevent CSWSH on both HTTP long-polling and WebSocket upgrades), Zod payload validation, live `assertVerifiedActiveUser` email-verification checks on chat writes, sender-only atomic message edit/soft-delete with redacted serialization, `64KB` buffer limit, and per-socket rate limiting (`30` events/`10s`) | Implemented (Phase 8 Tasks 1, 1A & Enhancements) |
| Notification Authorization & Privacy | `/api/v1/notifications` enforces `requireAuth` (no `requireVerifiedEmail`), `requireCsrf` on `PATCH`, Zod `ObjectId`/query validation, strict `recipient: req.user.id` scoping (`404` on non-owned IDs), atomic `isRead: false -> true` updates, `sanitizePublicUser` actor payloads with `Deleted User` fallback, and Socket.IO emission strictly to `user:<recipientId>` | Implemented (Phase 10 Task 2 — Backend) |
| Secret & Repo Hygiene | `.gitignore` excludes `.env` and `.env.*` while tracking `server/.env.example` | Configured |

---

## 2. Authorization & Data Isolation Guarantees

*To be documented with specific ownership and permission checks enforced at the API and Socket.IO layers.*

---

## 3. Security Audit Notes

### 2026-12-22 — Phase 4 Mongoose 9 Migration & Zero Vulnerabilities
- **Resolved:** Upgraded `mongoose` from `8.24.15` (`mongodb@6.20.0`) to `9.13.6` (`mongodb@7.9.1`), eliminating `GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, and `GHSA-c5cf-gf4q-92vj`.
- **Current Audit Status:** `npm --prefix server audit` reports **`0 vulnerabilities`** and `npm --prefix client audit` reports **`0 vulnerabilities`**.
- **Database Security Hygiene:** `User.passwordHash` uses `select: false`; `sanitizeMongoError` redacts `mongodb://` / `mongodb+srv://` URIs from logs; local `server/.env` is excluded by `.gitignore` and contains no committed secrets.

### 2026-12-22 — Phase 3 (Task 2) Zod 4 Upgrade & Audit Update
- **Resolved:** Upgraded `zod` from `3.25.76` to `4.6.7`, eliminating `GHSA-mrhx-c7xc-m3w5` (High).
- **Remaining Unresolved Vulnerabilities (`server/`):** `2 critical` (`mongoose@8.24.15` / `mongodb@6.20.0`) — deferred to Phase 4 when Mongoose/MongoDB connection is implemented.

### 2026-12-18 — Phase 1 Final Dependency Security Review
- **Resolved Vulnerabilities (2 Moderate — Dev Only):**
  - `nodemon@3.1.14` → `3.1.11` and `minimatch@10.2.6` → `3.1.5` via non-breaking `npm --prefix server audit fix`. Declared range `nodemon@^3.1.9` in `server/package.json` remains consistent with `server/package-lock.json`.
- **Unresolved Vulnerabilities (3 Total: 2 Critical, 1 High — Runtime Dependencies):**
  1. **`mongodb@6.20.0` (Critical, transitive via `mongoose@8.24.15`):**
     - `GHSA-qmhq-mh7j-xr7c` (Critical, `>=3.3.3 <7.8.0`): SRV validation can redirect database traffic outside the expected domain.
     - `GHSA-77w5-j825-v4qm` (High, `>=6.11.0 <6.22.0`): Timeout handling can expose other users' database replies.
     - `GHSA-c5cf-gf4q-92vj` (Moderate, `>=6.7.0 <7.9.0`): OIDC `ENVIRONMENT` confusion bypasses `ALLOWED_HOSTS` and leaks human-callback bearer tokens.
     - **Compatibility Finding:** `mongoose@8.24.15` is the final `8.x` release and pins `"mongodb": "~6.20.0"`. Upgrading `mongodb` independently to `6.22.0` or `7.8.0`/`7.9.0` is not supported by Mongoose `8.x`. No patched release exists within Mongoose `8.x`; full resolution requires migrating to `mongoose@9.13.6` (`mongodb@~7.9`, major breaking upgrade).
  2. **`mongoose@8.24.15` (Critical, direct runtime dependency, via `mongodb@6.20.0`):** Same root dependency path and major-version upgrade requirement (`mongoose@9.13.6`).
  3. **`zod@3.25.76` (High, direct runtime dependency):**
     - `GHSA-mrhx-c7xc-m3w5` (High, `<4.6.6`, CVSS 7.5): Memory exhaustion when validating oversized constrained collections.
     - **Compatibility Finding:** `zod@3.25.76` is the final `3.x` release; no patched Zod `3.x` release exists. First patched version is `zod@4.6.6` (latest `4.6.7`, major breaking upgrade with API changes to error formatting and schema helpers).
- **Defensive Measures vs. Residual Risk:**
  - Neither `mongoose`/`mongodb` nor `zod` vulnerabilities are fixed or fully mitigated in Phase 1. Request-body size limits alone do not completely mitigate `GHSA-mrhx-c7xc-m3w5`, and avoiding OIDC or using Atlas SRV does not eliminate `GHSA-77w5-j825-v4qm` or `GHSA-qmhq-mh7j-xr7c`.
  - **Future Upgrade Requirements:** Evaluate and approve major-version upgrades to `zod@4.6.7` (before Phase 3 validation implementation) and `mongoose@9.13.6` (before Phase 4 database implementation).
- **Frontend (`client/`):** `esbuild@0.25.12` approved via `npm --prefix client install-scripts approve esbuild`; `npm --prefix client audit` reports `0 vulnerabilities`.
