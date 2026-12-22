# Debugging and Known Issues

> **Document Status:** Active (Phase 1 Corrective Verification Complete)
> **Last Updated:** 2026-12-18

---

## 1. Active Known Issues & Manual Setup Notes

| ID | Area | Severity | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| P1-01 | Backend Dependencies | Resolved | Previously unresolved `mongoose@8.24.15` / `mongodb@6.20.0` critical vulnerabilities and `zod@3.25.76` high vulnerability are now resolved (`zod@4.6.7`, `mongoose@9.13.6`, `mongodb@7.9.1`). `npm audit` reports `0 vulnerabilities` in both `client/` and `server/`. | Resolved |
| P1-02 | Environment & Remote | Info | Local `server/.env` exists and is gitignored with blank `MONGODB_URI=` and `JWT_SECRET=`; user must supply real MongoDB Atlas URI in `server/.env` to verify live connection. No root `.env.example` exists. No Git remote configured yet. | Expected |

---

## 2. Debugging & Resolution Log

- **2026-12-18 (Phase 1 Verification):** Initial `Start-Process -FilePath "npm"` failed on Windows PowerShell because `npm` resolves to `npm.cmd`; resolved by invoking `node node_modules/vite/bin/vite.js` directly for the automated dev server startup probe.
- **2026-12-18 (Phase 1 Corrective Review — Backend Audit):** `npm --prefix server audit fix` resolved 2 moderate devDependency vulnerabilities by updating `nodemon` (`3.1.14 -> 3.1.11`) and `minimatch` (`10.2.6 -> 3.1.5`).
- **2026-12-18 (Phase 1 Corrective Review — Frontend `esbuild` Warning):** `npm --prefix client install-scripts approve esbuild` approved `esbuild@0.25.12` specifically; subsequent `npm install`, `vite build`, and `vite` dev server checks passed with zero warnings.
