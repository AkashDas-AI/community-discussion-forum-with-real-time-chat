# System Architecture

> **Document Status:** Active (Phase 9 — Real-Data Dashboard Integrated)
> **Last Updated:** 2026-12-22

---

## 1. High-Level Architecture Overview

The **Community Discussion Forum with Real-Time Chat** follows a **modular monolithic MERN architecture** with clean separation between the frontend (`client/`), backend (`server/`), and technical documentation (`docs/`).

```text
[Client: React + Vite + Tailwind CSS (port 5173)]
    ├── HTTP / REST API (Axios) ──────► [Server: Node.js + Express (port 5000)] ──► [MongoDB Atlas (Phase 4)]
    └── WebSocket (Socket.IO Client) ─► [Socket.IO Server (Phase 8)] ────────────► [MongoDB Atlas (Phase 8)]
```

---

## 2. Frontend & Backend Connection (Phase 1–3 Baseline)

- **Frontend Dev Server:** Vite (`http://localhost:5173`)
- **Frontend Routing Architecture:** `BrowserRouter` in `client/src/App.jsx` delegates to `AppRoutes` (`client/src/routes/AppRoutes.jsx`), separating `AuthLayout` (`/login`, `/register`) from `AppLayout` (`/dashboard`, `/discussions`, `/discussions/create`, `/discussions/:id`, `/communities`, `/communities/:id`, `/chat`, `/profile`), with `/` redirecting to `/dashboard` and `*` rendering `NotFoundPage`.
- **Frontend Mock Data Layer (Phase 2):** All pages and feature components read from centralized mock datasets and helpers in `client/src/data/mockData.js`. No backend API calls or persistent storage are connected yet.
- **Backend Server (Phase 3 Task 1):** Express.js (`http://localhost:5000`) wrapped with `node:http` (`http.createServer(app)`) in `server/server.js`, using centralized `env` configuration (`server/src/config/env.js`), `corsOptions` (`server/src/config/cors.js`), `helmet()`, JSON/URL-encoded parsing (`100kb` default limit), and versioned `/api/v1` routing (`server/src/routes/index.js`).
- **Authentication Flow (Phase 5 Task 1):** Frontend Axios (`client/src/services/api.js`) sends HttpOnly cookies (`withCredentials: true`) and double-submit `X-CSRF-Token` headers on mutating requests. `requireAuth` validates both the JWT access token and the active non-revoked MongoDB `Session` (`sid`). `POST /api/v1/auth/refresh` performs atomic token rotation and revokes the session `familyId` on reuse.
- **Health Check:** `GET /api/v1/health` and `GET /api/health` report liveness (`200`). `GET /api/v1/health/ready` and `GET /api/health/ready` report readiness (`200` when MongoDB connected, `503 DATABASE_NOT_READY` otherwise).
- **Database Lifecycle (Phase 4):** `server/server.js` connects to MongoDB via `server/src/config/database.js` (`mongoose@9.13.6`) before binding `server.listen()`, and disconnects MongoDB after `server.close()` during graceful shutdown.
- **Dashboard Data Flow (Phase 9):** `DashboardPage` requests `GET /api/v1/dashboard` via `dashboardService.js` (`AbortController` + sequence guard). `dashboard.service.js` executes parallel read-only Mongoose queries (`Discussion`, `Comment`, `Message`, `User`) and reuses `listConversations` to return scoped counts, recent/top discussions, active-thread comment activity, and redacted top conversations in one round-trip.
- **Socket.IO Connection (Phases 8 & 10):** Singleton `socket.io` server attached to `http.createServer(app)` with `HttpOnly` cookie auth and explicit `Origin` CSWSH validation (`allowRequest: verifySocketOrigin`). On the frontend, `NotificationProvider` (`AppLayout.jsx`) owns the single authenticated `socket.io-client` connection across all protected routes (`notification:new`, `notification:read`, `notification:all_read`), while `ChatPage.jsx` attaches/detaches only its own chat listeners without disconnecting on route change.

---

## 3. Data Flow (Client ↔ Server ↔ Database)

- **Phase 3 Task 2 Baseline:** `HTTP Request → Express Middleware (helmet, cors, express.json/urlencoded, apiRateLimiter on /api/v1) → Router → [validate(schema)] → Controller → Service → sendSuccess | (notFoundHandler → errorHandler)`.
- **Planned Layering (Phases 4–8):** `Routes → Validators (Zod 4) → Middleware (Auth/Rate Limit) → Controllers → Services → Mongoose Models → MongoDB Atlas`.

---

## 4. Directory Structure

```text
Community Discussion Forum with Real-Time Chat/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/ (common, layout, discussions, comments, chat, communities, notifications)
│   │   ├── pages/      (auth, dashboard, discussions, chat, communities, profile)
│   │   ├── layouts/
│   │   ├── routes/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── sockets/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── sockets/
│   │   ├── validators/
│   │   └── utils/
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── docs/               (15 technical documentation files)
├── .gitignore
├── package.json
├── README.md
└── LICENSE
```
