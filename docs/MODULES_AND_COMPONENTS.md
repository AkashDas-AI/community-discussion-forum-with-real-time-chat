# Modules and Components

> **Document Status:** Active (Phase 1 — Directory & Bootstrap Files Created)
> **Last Updated:** 2026-12-18

---

## 1. Backend Modules

| Module / File | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| Express App Bootstrap | `server/app.js` | Configures `helmet`, `cors`, `express.json()`, and `GET /api/health` | Implemented |
| Server Entry Point | `server/server.js` | Loads `dotenv` and starts HTTP listener on `PORT` (default `5000`) | Implemented |
| Domain Directories | `server/src/{config,controllers,middleware,models,routes,services,sockets,validators,utils}` | Reserved modular folders for Phases 3–8 | Scaffolded |

---

## 2. Frontend Components & Pages

| Component / File | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| HTML Entry | `client/index.html` | Root HTML document mounting `#root` and `/src/main.jsx` | Implemented |
| React Entry | `client/src/main.jsx` | Renders `<App />` inside `StrictMode` and imports `index.css` | Implemented |
| Root App Component | `client/src/App.jsx` | Minimal Phase 1 placeholder shell styled with Tailwind CSS | Implemented |
| Global Stylesheet | `client/src/index.css` | Imports Tailwind CSS v4 via `@import "tailwindcss";` | Implemented |
| Feature Directories | `client/src/{components,pages,layouts,routes,context,hooks,services,sockets,utils}` | Reserved modular folders for Phases 2 & 7–10 | Scaffolded |

---

## 3. Shared Utilities & State Management

*To be populated in Phases 2–9 as Context API providers, Axios services, and Socket.IO client helpers are implemented.*
