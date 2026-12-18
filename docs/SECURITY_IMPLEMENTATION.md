# Security Implementation

> **Document Status:** Initialized (Pre-Implementation)
> **Last Updated:** 2026-12-18

---

## 1. Security Architecture & Controls

*To be populated as security measures are implemented across the stack.*

| Control Area | Implementation Details | Status |
| :--- | :--- | :--- |
| Password Storage | `bcryptjs` installed (`2.4.3`); hashing to be implemented in Phase 5 | Pending (Phase 5) |
| Token / Session Security | `jsonwebtoken` installed (`9.0.3`); JWT auth to be implemented in Phase 5 | Pending (Phase 5) |
| Input Validation & Sanitization | `zod` installed (`3.25.76`); validators to be implemented in Phases 3–7 | Pending (Phase 3+) |
| CORS Policy | `cors` (`2.8.6`) configured in `server/app.js` with `CLIENT_URL` origin & `credentials: true` | Baseline Configured |
| Security Headers (e.g., Helmet) | `helmet` (`8.3.1`) enabled globally in `server/app.js` | Baseline Configured |
| Rate Limiting & Brute-Force Protection | `express-rate-limit` installed (`7.5.1`); to be wired in Phase 3 / Phase 11 | Pending (Phase 3+) |
| Injection & XSS Protection | Mongoose ODM + Zod validation + Helmet planned | Pending (Phase 3+) |
| Socket.IO Auth & Payload Validation | `socket.io` (`4.8.4`) installed; socket auth middleware planned for Phase 8 | Pending (Phase 8) |
| Secret & Repo Hygiene | `.gitignore` excludes `.env` and `.env.*` while tracking `server/.env.example` | Configured |

---

## 2. Authorization & Data Isolation Guarantees

*To be documented with specific ownership and permission checks enforced at the API and Socket.IO layers.*

---

## 3. Security Audit Notes

### 2026-12-18 — Phase 1 Backend `npm audit` & Frontend `allowScripts` Review
- **Initial Backend Audit (`server/`):** Reported 5 vulnerabilities (2 moderate, 1 high, 2 critical):
  1. `minimatch@10.2.6` (Moderate, transitive via `nodemon@3.1.14`, devDependency only) — GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4.
  2. `nodemon@3.1.14` (Moderate, direct devDependency, via `minimatch`).
  3. `mongodb@6.20.0` (Critical, transitive via `mongoose@8.24.15`, runtime dependency) — GHSA-qmhq-mh7j-xr7c (Critical), GHSA-77w5-j825-v4qm (High), GHSA-c5cf-gf4q-92vj (Moderate).
  4. `mongoose@8.24.15` (Critical, direct runtime dependency, via `mongodb`).
  5. `zod@3.25.76` (High, direct runtime dependency) — GHSA-mrhx-c7xc-m3w5 (memory exhaustion on oversized constrained collections).
- **Remediation Applied:** Ran `npm --prefix server audit fix` (non-breaking). This updated `nodemon` (`3.1.14 -> 3.1.11`) and `minimatch` (`10.2.6 -> 3.1.5`), resolving both moderate devDependency vulnerabilities.
- **Remaining Residual Risks (3 vulnerabilities: 1 high, 2 critical):**
  - `mongoose@8.24.15` / `mongodb@6.20.0`: Patch requires major-version upgrade to `mongoose@9.13.6` (`isSemVerMajor: true`). Deferred to avoid unapproved breaking major upgrades; mitigated operationally by using a trusted MongoDB Atlas SRV URI and not using OIDC human-callback auth.
  - `zod@3.25.76`: Patch requires major-version upgrade to `zod@4.6.7` (`isSemVerMajor: true`). Deferred to avoid breaking Zod v3 -> v4 API changes; to be mitigated in Phases 3–7 by enforcing strict `express.json()` body size limits and bounded array/collection lengths.
- **Frontend `allowScripts` (`client/`):** Approved `esbuild@0.25.12` specifically via `npm --prefix client install-scripts approve esbuild` without disabling global script protections. `npm --prefix client audit` reports `0 vulnerabilities`.
