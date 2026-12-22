# GitHub and Deployment

> **Document Status:** Completed (Public GitHub Repository Published & CI Verified)
> **Last Updated:** 2026-12-23

---

## 1. Git & GitHub Configuration

- **Public Repository URL:** https://github.com/AkashDas-AI/community-discussion-forum-with-real-time-chat
- **Visibility / Default Branch:** Public / `main`
- **Publication Date:** 2026-12-23
- **Local Repository:** Initialized on branch `main`
- **Commit Author:** `Akash Das` (configured locally via `git config --local user.name "Akash Das"`)
- **Configured Remote:** `origin` -> `https://github.com/AkashDas-AI/community-discussion-forum-with-real-time-chat.git` (tracking `main...origin/main`)
- **Repository Topics (20):** `community-forum`, `discussion-forum`, `express`, `full-stack-development`, `github-actions`, `javascript`, `jwt-authentication`, `mongodb`, `mongoose`, `nodejs`, `notifications`, `react`, `reactjs`, `real-time-chat`, `real-time-messaging`, `rest-api`, `socket-io`, `tailwindcss`, `vite`, `websocket`
- **`.gitignore`:** Root `.gitignore` excludes `node_modules/`, `.env`, `.env.*`, `dist/`, `build/`, logs, coverage, OS/editor files, and `docs/interview-preparation/` while allowing `.env.example`
- **Directory Preservation:** Empty planned directories under `client/` (22) and `server/src/` (9) are preserved in Git via `.gitkeep` files.
- **License:** MIT License (`LICENSE`, Copyright 2026 Akash Das)

---

## 2. Branch Strategy

- Primary branch: `main`
- All phase work is committed cleanly on the active branch and pushed to the configured remote once available.
- Never force-push, overwrite remote history, or change remote URLs without explicit approval.

---

## 3. Commit Conventions

All commits follow the structured format:

`type(scope): concise description of the change`

- **Approved Types:** `feat`, `fix`, `test`, `docs`, `refactor`, `chore`, `style`, `perf`
- **Rules:**
  - Lowercase types and scopes.
  - Start descriptions with an action verb (`implement`, `add`, `configure`, `document`, `update`, `resolve`, `prevent`, `improve`, `refactor`).
  - Keep commits logically scoped per feature, module, test, fix, or documentation update.
  - Never use generic phase-only messages or numerical prefixes.

---

## 4. Push & Clean Working Tree Workflow

1. Inspect `git status` and staged changes to ensure no secrets or sensitive files (`.env`, credentials, tokens) are included.
2. Verify current branch and configured remote (`git remote -v`).
3. Push commits to the configured remote branch when a remote is available, and verify push success and commit hashes.
4. Maintain `nothing to commit, working tree clean` at the end of every phase.

---

## 5. Build & Continuous Integration

- **Production Frontend Build:** `npm run build:client` (`vite build` with `manualChunks` splitting `vendor` and `realtime`; `196` modules, `0` warnings).
- **GitHub Actions CI (`.github/workflows/ci.yml`):**
  - Triggers on `push` and `pull_request` to `main`, `ubuntu-latest`, Node.js `22`, least-privilege `permissions: contents: read`.
  - Steps: `npm --prefix server ci`, `npm --prefix client ci`, `npm test` (with scoped test-only dummy `JWT_SECRET`), `npm run build:client`, `npm --prefix server audit --audit-level=high`, `npm --prefix client audit --audit-level=high`.
  - Verified passing run (`e11d5de`): https://github.com/AkashDas-AI/community-discussion-forum-with-real-time-chat/actions/runs/51189425376 (`148/148` tests, build clean, `0` vulnerabilities).

---

## 6. Deployment Architecture

No automatic production deployment is configured. For future production deployment: configure `NODE_ENV=production`, strong `JWT_SECRET`, `MONGODB_URI`, exact `CLIENT_URL`, exact `TRUST_PROXY` hop count, `COOKIE_SECURE=true`, optional `SMTP_*` variables, and verify `GET /api/v1/health/ready` returns HTTP `200`.
