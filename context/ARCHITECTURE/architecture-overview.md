# Architecture Overview

GestStock FMP is a modular monolith on the backend with a single-page React frontend,
Dockerized runtime services, and ten installed local Django apps (`users`, `resources`,
`procurement`, `requests`, `decharge`, `returns`, `alerts`, `reporting`, `chat`, `core`).
The codebase uses the app split as its actual source of truth for structure and ownership.

## System Shape
- The Django project is the source of truth for business rules, authorization, persistence, notifications, and document generation.
- The React app is a role-scoped shell that renders pages for procurement, stock, requests, returns, reporting, and administration.
- Celery handles long-running extraction, PDF generation, and scheduled alert jobs across the `ocr`, `pdf`, and `alerts` queues.
- PostgreSQL is the primary runtime database in Docker; SQLite remains a local development fallback in the workspace.

## Main Components
- Auth and user directory: custom user model, roles, services, beneficiaries, locations, suppliers, and audit log.
- Procurement pipeline: document upload, extraction, staging review, market creation, lot creation, and receipt confirmation.
- Inventory: ressources, stocks, inventory instances, and stock movement history.
- Service demand pipeline: demande creation, validation, decharge generation, signature, and delivery completion.
- Returns and alerting: retour decisioning, deadline monitoring, notification creation, and notification cleanup.
- Reporting: aggregated KPIs over stock, demandes, decharges, retours, and imports.
- Chat assistant: implemented as a tool-calling loop in `apps/chat`, with 11 registered tool functions and an OpenAI-compatible LLM endpoint configured in Django settings.

## Responsibility Boundaries
- Models enforce structural invariants and many derived values.
- Views own API orchestration, filtering, permissions, and action-level workflow transitions.
- Signals keep cross-model side effects synchronized after save/delete events.
- Tasks handle OCR, PDF rendering, external calls, and periodic alert generation.
- Serializers define surface shape, but they are not the main source of domain behavior.

## Failure Characteristics
- A failure in Celery can leave an import in intermediate state, although some import paths retry synchronously or mark the record rejected.
- Notification creation is intentionally best-effort in several places; the business flow may complete even if notifications fail.
- PDF generation depends on filesystem templates and may retry before surfacing a failure.
- Route-level permission mistakes can silently expose read surfaces because several endpoints use role checks rather than object-level ACLs alone.
- The codebase currently expects an OpenAI-compatible chat-completions endpoint; any on-prem Ollama/Mistral description should be treated as out-of-date unless the runtime configuration is changed.
