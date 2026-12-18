# Debugging and Known Issues

> **Document Status:** Active (Phase 1 Corrective Verification Complete)
> **Last Updated:** 2026-12-18

---

## 1. Active Known Issues & Manual Setup Notes

| ID | Area | Severity | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| P1-01 | Backend Dependencies | Critical / High | Remaining 3 unresolved `npm audit` vulnerabilities in `server/`: `mongoose@8.24.15` / `mongodb@6.20.0` (2 critical: GHSA-qmhq-mh7j-xr7c, GHSA-77w5-j825-v4qm, GHSA-c5cf-gf4q-92vj; `mongoose@8.24.15` is the final `8.x` release and pins `mongodb@~6.20.0`, so resolution requires major upgrade to `mongoose@9.13.6`) and `zod@3.25.76` (1 high: GHSA-mrhx-c7xc-m3w5; `zod@3.25.76` is the final `3.x` release, so resolution requires major upgrade to `zod@4.6.7`). Neither is fixed or fully mitigated; major-version upgrade approval is required before Phases 3–4. | Unresolved (Major Upgrade Required) |
| P1-02 | Environment & Remote | Info | No `server/.env` file created (intentionally excluded from Git); developer must copy `server/.env.example` to `server/.env` and supply MongoDB Atlas / JWT values in Phases 4–5. No Git remote configured yet. | Expected |

---

## 2. Debugging & Resolution Log

- **2026-12-18 (Phase 1 Verification):** Initial `Start-Process -FilePath "npm"` failed on Windows PowerShell because `npm` resolves to `npm.cmd`; resolved by invoking `node node_modules/vite/bin/vite.js` directly for the automated dev server startup probe.
- **2026-12-18 (Phase 1 Corrective Review — Backend Audit):** `npm --prefix server audit fix` resolved 2 moderate devDependency vulnerabilities by updating `nodemon` (`3.1.14 -> 3.1.11`) and `minimatch` (`10.2.6 -> 3.1.5`).
- **2026-12-18 (Phase 1 Corrective Review — Frontend `esbuild` Warning):** `npm --prefix client install-scripts approve esbuild` approved `esbuild@0.25.12` specifically; subsequent `npm install`, `vite build`, and `vite` dev server checks passed with zero warnings.
