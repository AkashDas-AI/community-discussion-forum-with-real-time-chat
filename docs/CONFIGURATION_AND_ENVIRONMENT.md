# Configuration and Environment

> **Document Status:** Active (Phase 1 — Dependencies & Config Installed)
> **Last Updated:** 2026-12-18

---

## 1. Runtime Environment

- **Node.js:** `v22.23.2`
- **npm:** `12.0.2`

---

## 2. Installed Dependencies

### 2.1 Backend Dependencies (`server/package.json` — ES Modules `"type": "module"`)
| Package | Installed Version | Purpose |
| :--- | :--- | :--- |
| `express` | `4.22.3` | HTTP server and REST API framework |
| `mongoose` | `9.13.6` | MongoDB ODM (bundled driver `mongodb@7.9.1`; migrated from `8.24.15` in Phase 4, resolving both critical audit vulnerabilities) |
| `dotenv` | `16.6.1` | Environment variable loading |
| `cors` | `2.8.6` | Cross-Origin Resource Sharing middleware |
| `bcryptjs` | `2.4.3` | Password hashing |
| `jsonwebtoken` | `9.0.3` | JWT signing and verification |
| `socket.io` | `4.8.4` | Real-time WebSocket server |
| `helmet` | `8.3.1` | HTTP security headers |
| `express-rate-limit` | `7.5.1` | Request rate limiting |
| `nodemailer` | `8.0.x` (latest installed) | SMTP email delivery for verification and password recovery (installed Phase 5 Task 2) |
| `cookie-parser` | `1.4.7` | Parses HttpOnly authentication and CSRF cookies in Express (installed Phase 5 Task 1) |
| `zod` | `4.6.7` | Schema-based environment and request validation (upgraded from `3.25.76` in Phase 3 Task 2) |
| `nodemon` (dev) | `3.1.11` | Auto-reload development server (downgraded from `3.1.14` via `npm audit fix` to resolve `minimatch` advisory) |

### 2.2 Frontend Dependencies (`client/package.json` — ES Modules `"type": "module"`)
| Package | Installed Version | Purpose |
| :--- | :--- | :--- |
| `react` | `19.3.1` | UI component library |
| `react-dom` | `19.3.1` | React DOM renderer |
| `react-router-dom` | `7.18.8` | Client-side routing |
| `axios` | `1.22.0` | HTTP client |
| `socket.io-client` | `4.8.4` | Real-time WebSocket client |
| `vite` (dev) | `6.4.6` | Frontend dev server and bundler |
| `@vitejs/plugin-react` (dev) | `4.7.0` | React Fast Refresh and JSX transform |
| `tailwindcss` (dev) | `4.3.5` | Utility-first CSS framework (v4) |
| `@tailwindcss/vite` (dev) | `4.3.5` | Vite plugin for Tailwind CSS v4 |

---

## 3. Configuration Files

- **Root `package.json`:** Provides convenience scripts `dev:client`, `dev:server`, `start:server`, and `build:client`.
- **`client/package.json`:** Includes `"allowScripts": { "esbuild": true }` (approved via `npm --prefix client install-scripts approve esbuild` for `esbuild@0.25.12`).
- **`client/vite.config.js`:** Configures `@vitejs/plugin-react` and `@tailwindcss/vite`.
- **`client/src/index.css`:** Uses Tailwind CSS v4 `@import "tailwindcss";` syntax.
- **`.gitignore`:** Excludes `node_modules/`, `.env`, `.env.*` (while allowing `.env.example`), `dist/`, `build/`, logs, coverage, and OS/editor files.

---

## 4. Environment Variables (`server/.env.example`)

| Variable | Scope | Required | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | Server | Yes | Express HTTP server port (default `5000`) |
| `NODE_ENV` | Server | Yes | Runtime environment (`development` / `production`) |
| `CLIENT_URL` | Server | Yes (Prod) | Allowed frontend origin for CORS (defaults to `http://localhost:5173` in non-production; required in `production`) |
| `API_PREFIX` | Server | No | Versioned REST API prefix (default `/api/v1`) |
| `JSON_BODY_LIMIT` | Server | No | Maximum JSON/URL-encoded request payload size (default `100kb`) |
| `TRUST_PROXY` | Server | No | Express proxy trust setting: `"false"` (default, ignores forwarded headers) or positive integer hop count (e.g., `1`). Production deployments must set this to match their actual trusted proxy topology. |
| `RATE_LIMIT_WINDOW_MS` | Server | No | Rate-limit window in milliseconds (default `900000` / 15 min) |
| `RATE_LIMIT_MAX` | Server | No | Max general API requests per window per IP (default `100`) |
| `AUTH_RATE_LIMIT_MAX` | Server | No | Max auth requests per window per IP for Phase 5 `authRateLimiter` (default `20`) |
| `MONGODB_URI` | Server | Yes (Prod / Startup) | MongoDB Atlas SRV URI (must start with `mongodb://` or `mongodb+srv://`; required in `production` and to start `server.js`) |
| `MONGODB_DB_NAME` | Server | No | Target MongoDB database name (default `community_forum`) |
| `MONGODB_SERVER_SELECTION_TIMEOUT_MS` | Server | No | Server selection timeout in ms (default `5000`) |
| `MONGODB_CONNECT_TIMEOUT_MS` | Server | No | Initial connection timeout in ms (default `10000`) |
| `MONGODB_MAX_RETRIES` | Server | No | Bounded startup connection retries (default `3`) |
| `MONGODB_RETRY_DELAY_MS` | Server | No | Delay between retries in ms (default `2000`) |
| `JWT_SECRET` | Server | Yes (Prod / Auth) | 48-byte random hex secret in gitignored `server/.env` (min 32 chars) |
| `JWT_ACCESS_EXPIRES_IN` | Server | No | Access token lifetime (default `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | Server | No | Refresh token lifetime (default `7d`) |
| `ACCESS_COOKIE_NAME` / `REFRESH_COOKIE_NAME` / `CSRF_COOKIE_NAME` | Server | No | Cookie names (`access_token`, `refresh_token`, `csrf_token`) |
| `COOKIE_SAME_SITE` | Server | No | `lax` (default), `strict`, or `none` |
| `COOKIE_SECURE` | Server | No | Defaults to `true` in `production`; must be `true` when `COOKIE_SAME_SITE=none` |
| `COOKIE_DOMAIN` | Server | No | Optional cookie domain |
| `VITE_API_URL` | Client | No | Backend API base URL (default `http://localhost:5000/api/v1`) |
| `VITE_CSRF_COOKIE_NAME` | Client | No | CSRF cookie name read by Axios (default `csrf_token`) |
| `EMAIL_VERIFICATION_EXPIRES_IN` / `PASSWORD_RESET_EXPIRES_IN` | Server | No | Token lifetimes (`24h` / `30m` defaults) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Server | Optional (Dev) | SMTP credentials for email verification & password recovery (`503` if unset) |
