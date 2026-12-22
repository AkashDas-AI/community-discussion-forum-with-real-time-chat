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
| `mongoose` | `8.24.15` | MongoDB ODM (final `8.x` release; pins `mongodb@~6.20.0`; major upgrade to `9.x` tracked as pre-Phase 4 security decision) |
| `dotenv` | `16.6.1` | Environment variable loading |
| `cors` | `2.8.6` | Cross-Origin Resource Sharing middleware |
| `bcryptjs` | `2.4.3` | Password hashing |
| `jsonwebtoken` | `9.0.3` | JWT signing and verification |
| `socket.io` | `4.8.4` | Real-time WebSocket server |
| `helmet` | `8.3.1` | HTTP security headers |
| `express-rate-limit` | `7.5.1` | Request rate limiting |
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
| `MONGODB_URI` | Server | Phase 4+ | MongoDB Atlas connection string placeholder |
| `JWT_SECRET` | Server | Phase 5+ | Secret key for signing JWTs |
| `JWT_EXPIRES_IN` | Server | Phase 5+ | JWT expiration duration (e.g., `7d`) |
