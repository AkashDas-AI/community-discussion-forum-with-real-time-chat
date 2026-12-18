# Debugging and Known Issues

> **Document Status:** Active (Phase 1)
> **Last Updated:** 2026-12-18

---

## 1. Active Known Issues & Manual Setup Notes

| ID | Area | Severity | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| P1-01 | Backend Dependencies | Info | `npm install` in `server/` reported 5 audit vulnerabilities (2 moderate, 1 high, 2 critical) in transitive dependencies at install time. Review with `npm audit` before production deployment. | Open (Deferred to Phase 11) |
| P1-02 | Frontend Dependencies | Info | `npm install` in `client/` logged `esbuild@0.25.12` postinstall script blocked by npm `allowScripts` policy; `vite build` and `vite` dev server still succeeded cleanly. | Monitoring |
| P1-03 | Environment & Remote | Info | No `server/.env` file created (intentionally excluded from Git); developer must copy `server/.env.example` to `server/.env` and supply MongoDB Atlas / JWT values in Phases 4–5. No Git remote configured yet. | Expected |

---

## 2. Debugging & Resolution Log

- **2026-12-18 (Phase 1 Verification):** Initial `Start-Process -FilePath "npm"` failed on Windows PowerShell because `npm` resolves to `npm.cmd`; resolved by invoking `node node_modules/vite/bin/vite.js` directly for the automated dev server startup probe.
