# Folder Structure

## Repository Root
- `backend/`: Django project and all server-side business logic.
- `frontend/`: React SPA and UI shell.
- `context/`: this generated knowledge system.
- `report/`: thesis/report artifacts and diagrams.
- top-level scripts: setup, seeding, cleanup, and reverse-engineering helpers.

## `backend/`
- Why it exists: hosts API, models, tasks, signals, admin, and runtime configuration.
- Owns: database schema, permissions, background jobs, document generation, notifications.
- Never place here: frontend pages, build output, or repo-wide documentation.
- Related modules: `backend/config`, `backend/apps/*`, `backend/scripts`.

## `backend/apps/users`
- Owns: identity, roles, services, beneficiaries, locations, suppliers, audit browsing.
- Never place here: inventory or procurement state machines.
- Related modules: every other backend app.

## `backend/apps/resources`
- Owns: taxonomy, resource masters, stock, instances, movements, and stock services/signals.
- Never place here: request validation or document extraction code.
- Related modules: procurement, requests, decharge, returns, reporting.

## `backend/apps/procurement`
- Owns: imports, markets, staging, lot creation, OCR/PDF extractors, market receipt workflow.
- Never place here: request or return state transitions.
- Related modules: resources, users, alerts, Celery.

## `backend/apps/requests` and `backend/apps/decharge`
- Owns: demande lifecycle, decharge issuance, signature lifecycle.
- Never place here: master data or document extraction.
- Related modules: resources, users, alerts.

## `backend/apps/returns`, `backend/apps/alerts`, `backend/apps/reporting`, `backend/apps/chat`, `backend/apps/core`
- Owns: returns workflow, notifications/alerts, analytics, AI chat, shared primitives.
- Never place here: new unrelated domain state machines.
- Related modules: all domain apps.

## `frontend/src`
- Owns: SPA bootstrap, router, page components, shared UI, API client helpers, state store.
- Never place here: Python scripts, backend models, migration logic.
- Related modules: `src/pages`, `src/components`, `src/store`, `src/api`.
