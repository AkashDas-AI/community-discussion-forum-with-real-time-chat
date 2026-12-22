# Debugging and Known Issues

> **Document Status:** Active (Phase 1 Corrective Verification Complete)
> **Last Updated:** 2026-12-18

---

## 1. Active Known Issues & Manual Setup Notes

| ID | Area | Severity | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| P1-01 | Backend Dependencies | Resolved | Previously unresolved `mongoose@8.24.15` / `mongodb@6.20.0` critical vulnerabilities and `zod@3.25.76` high vulnerability are now resolved (`zod@4.6.7`, `mongoose@9.13.6`, `mongodb@7.9.1`). `npm audit` reports `0 vulnerabilities` in both `client/` and `server/`. | Resolved |
| P1-02 | Environment & Remote | Info | Local `server/.env` is gitignored and configured with the live MongoDB Atlas URI (`JWT_SECRET=` remains blank until Phase 5). No root `.env.example` exists. No Git remote configured yet. | Expected |

---

## 2. Debugging & Resolution Log

- **2026-12-18 (Phase 1 Verification):** Initial `Start-Process -FilePath "npm"` failed on Windows PowerShell because `npm` resolves to `npm.cmd`; resolved by invoking `node node_modules/vite/bin/vite.js` directly for the automated dev server startup probe.
- **2026-12-18 (Phase 1 Corrective Review — Backend Audit):** `npm --prefix server audit fix` resolved 2 moderate devDependency vulnerabilities by updating `nodemon` (`3.1.14 -> 3.1.11`) and `minimatch` (`10.2.6 -> 3.1.5`).
- **2026-12-22 (Phase 4 Live Atlas Setup):**
  - `dotenv.config()` previously resolved relative to `process.cwd()`, missing `server/.env` when started from repo root; fixed in `server/src/config/env.js` to resolve `path.resolve(__dirname, '../../.env')`.
  - Node.js c-ares SRV lookup failed with `querySrv ECONNREFUSED`; added a targeted `dns.setServers(['1.1.1.1', '8.8.8.8'])` fallback on `querySrv ECONNREFUSED` in `server/src/config/database.js`.
  - Removed accidental trailing template text after `w=majority` in local gitignored `server/.env` that caused `MongoWriteConcernError` on `createCollection()`.
