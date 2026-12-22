# Technical Documentation

Welcome to the technical documentation for **Community Discussion Forum with Real-Time Chat**.

This directory serves as the single source of truth for the project's architecture, database design, REST APIs, authentication and security controls, real-time Socket.IO messaging, notifications, testing reports, configuration, and development history.

---

## Documentation Index

### Overview & Architecture
| Document | Description |
| :--- | :--- |
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Project scope, 12-phase roadmap tracker, and status summary |
| [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | High-level modular monolithic MERN architecture and directory structure |
| [APPLICATION_WORKFLOWS_AND_DATA_FLOW.md](./APPLICATION_WORKFLOWS_AND_DATA_FLOW.md) | End-to-end data-flow and Mermaid sequence diagrams, seeded data sources, and startup/shutdown lifecycle |
| [MODULES_AND_COMPONENTS.md](./MODULES_AND_COMPONENTS.md) | Complete inventory of backend modules, frontend components, services, contexts, and utilities |

### Backend, Database & APIs
| Document | Description |
| :--- | :--- |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | MongoDB Atlas setup, Mongoose 9 schemas, relationships, validation rules, and indexes |
| [API_ENDPOINTS.md](./API_ENDPOINTS.md) | REST API v1 endpoints, middleware, request/response envelopes, and status codes |
| [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md) | JWT HttpOnly cookie auth, refresh rotation, reuse detection, CSRF, RBAC, email verification, and account lifecycle |
| [SECURITY_IMPLEMENTATION.md](./SECURITY_IMPLEMENTATION.md) | Defense-in-depth security controls, Helmet, CORS, Zod 4 validation, rate limiting, and audit history |

### Features & Real-Time Systems
| Document | Description |
| :--- | :--- |
| [DISCUSSION_AND_COMMENT_SYSTEMS.md](./DISCUSSION_AND_COMMENT_SYSTEMS.md) | Discussion CRUD, search/filter/sort/pagination, 1-level replies, and soft-deletion behavior |
| [REALTIME_CHAT_AND_MESSAGING.md](./REALTIME_CHAT_AND_MESSAGING.md) | Socket.IO server/client architecture, events catalog, canonical rooms, idempotency, receipts, and message management |
| [NOTIFICATIONS_AND_PRESENCE.md](./NOTIFICATIONS_AND_PRESENCE.md) | Persistent real-time notifications, shared socket lifecycle, and multi-tab online presence tracking |

### Setup, Testing, Deployment & History
| Document | Description |
| :--- | :--- |
| [CONFIGURATION_AND_ENVIRONMENT.md](./CONFIGURATION_AND_ENVIRONMENT.md) | Installed dependencies, configuration files, and environment variable references (no secret values) |
| [TESTING_REPORTS.md](./TESTING_REPORTS.md) | Automated unit, HTTP integration, and live Socket.IO test results, coverage metrics, and manual QA records |
| [DEBUGGING_AND_KNOWN_ISSUES.md](./DEBUGGING_AND_KNOWN_ISSUES.md) | Troubleshooting log, root-cause analyses, resolved defects, and retained known limitations |
| [GITHUB_AND_DEPLOYMENT.md](./GITHUB_AND_DEPLOYMENT.md) | Git workflow, commit conventions, and deployment guidance |
| [EXECUTION_LOG.md](./EXECUTION_LOG.md) | Chronological development log across completed phases |

---

## Notes

- All documents reflect the **actual implemented codebase** and clearly distinguish automated verification from user-performed manual verification.
- Sensitive values (`.env` contents, MongoDB URIs, JWT secrets, SMTP credentials, personal emails, and specific IP addresses) are excluded from public documentation.
- Personal study/interview-preparation notes are stored locally in a gitignored subdirectory and are not published to GitHub.
