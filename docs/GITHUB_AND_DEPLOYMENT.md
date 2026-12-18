# GitHub and Deployment

> **Document Status:** Active (Git Workflow Configured; Remote Pending)
> **Last Updated:** 2026-12-18

---

## 1. Git & GitHub Configuration

- **Local Repository:** Initialized on branch `main`
- **Commit Author:** `Akash Das` (configured locally via `git config --local user.name "Akash Das"`)
- **Configured Remote:** None configured yet (`git remote -v` empty)
- **`.gitignore`:** Created in root `.gitignore`; excludes `node_modules/`, `.env`, `.env.*`, `dist/`, `build/`, logs, coverage, and OS/editor files while allowing `.env.example`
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

## 5. Build & Packaging

*To be documented with frontend and backend build commands and artifact outputs.*

---

## 6. Deployment Architecture

*To be documented when deployment targets, hosting services, database hosting, environment configuration, and health checks are set up.*
