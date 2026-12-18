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
