# AI Index

This is the fastest entry point for understanding and extending FMPDF.

## Project Summary
FMPDF is a Django + React system for procurement, inventory, service requests, delivery receipts, returns, alerts, reporting, and an AI-assisted chat assistant for magasin operations.

The backend owns the business rules and persistence. The frontend is a role-based SPA with pages for gestionnaire, chef, financiere, admin, and shared procurement flows.

## Technology Stack
- Backend: Django, Django REST Framework, SimpleJWT, django-filter, drf-spectacular
- Async: Celery, Redis, django-celery-beat, django-celery-results
- Data: PostgreSQL in Docker, SQLite for local fallback
- Frontend: React 18, Vite, React Router, Zustand, React Query, Axios, Zod, React Hook Form
- Document processing: openpyxl, pdfplumber, ReportLab, Pillow
- AI integration: the codebase implements a tool-calling assistant in `apps/chat` and currently points to an OpenAI-compatible chat-completions endpoint in Django settings.

## Main Domains
- Users and access control: [backend/apps/users](../backend/apps/users)
- Resources and stock: [backend/apps/resources](../backend/apps/resources)
- Procurement and document extraction: [backend/apps/procurement](../backend/apps/procurement)
- Requests and decharges: [backend/apps/requests](../backend/apps/requests), [backend/apps/decharge](../backend/apps/decharge)
- Returns: [backend/apps/returns](../backend/apps/returns)
- Alerts and notifications: [backend/apps/alerts](../backend/apps/alerts)
- Reporting: [backend/apps/reporting](../backend/apps/reporting)
- Chat assistant: [backend/apps/chat](../backend/apps/chat)
- Shared infrastructure: [backend/apps/core](../backend/apps/core)

## Critical Business Flows
1. Import a financial document, extract lines, classify items, create stock or inventory instances, then send the import to gestionnaire review.
2. Create a service demande, validate it, generate a decharge, sign it, and propagate delivery quantities back to the demande.
3. Record material returns, decide repair/reassign/scrap, and update instance state plus stock movement history.
4. Run deadline monitoring for marchés and publish alerts and notifications.
5. Query stock, inventory, and movement information through the chat assistant tools.

## Important Files
- Django settings: [backend/config/settings/base.py](../backend/config/settings/base.py)
- Global URLs: [backend/config/urls.py](../backend/config/urls.py)
- Celery app: [backend/config/celery.py](../backend/config/celery.py)
- Frontend app entry: [frontend/src/main.jsx](../frontend/src/main.jsx)
- Frontend router: [frontend/src/App.jsx](../frontend/src/App.jsx)
- Container orchestration: [docker-compose.yml](../docker-compose.yml), [docker-compose.dev.yml](../docker-compose.dev.yml)
- Project bootstrap: [README.md](../README.md)

## Known Risks
- Business logic is spread across models, views, signals, and tasks rather than a single service layer.
- Several workflows depend on Celery; local fallback exists for some import paths but not for all failure modes.
- There are duplicated or alias routes in several apps and placeholder routes in the frontend router.
- The workspace contains stray frontend artifacts and duplicate SQLite databases that should not be treated as source truth.
- The AI chat assistant is configured against an OpenAI-compatible endpoint in the codebase; tool schemas must stay in sync with backend models either way.

## Quick Navigation
- Architecture: [ARCHITECTURE/architecture-overview.md](ARCHITECTURE/architecture-overview.md)
- Codebase map: [CODEBASE/folder-structure.md](CODEBASE/folder-structure.md)
- Business rules: [BUSINESS/business-rules.md](BUSINESS/business-rules.md)
- Database schema: [DATABASE/schema.md](DATABASE/schema.md)
- API surface: [API/api-overview.md](API/api-overview.md)
- Operations: [OPERATIONS/deployment.md](OPERATIONS/deployment.md)
- Common tasks: [KNOWLEDGE/common-tasks.md](KNOWLEDGE/common-tasks.md)
- ADRs: [DECISIONS/adr-001-custom-user-rbac.md](DECISIONS/adr-001-custom-user-rbac.md)
