# Maintainer Guide

If you only have one week, study the system in this order:
1. Read [context/AI_INDEX.md](AI_INDEX.md).
2. Read the business rules and schema docs.
3. Trace the three main workflows: import, demande/decharge, and returns.
4. Inspect the permissions and signal layers.
5. Review frontend routing to understand what users actually see.

## Most Critical Modules
- `backend/apps/procurement`
- `backend/apps/resources`
- `backend/apps/requests`
- `backend/apps/decharge`
- `backend/apps/returns`
- `backend/apps/alerts`
- `backend/apps/users`

## Fragile Areas
- Anything that mutates stock or instance state.
- Any path that creates or reuses documents with auto-generated numbers.
- Celery-backed import, PDF, and alert workflows.
- The chat assistant tool wiring.
- The frontend router, because some routes are still placeholders.

## Files to Change Cautiously
- [backend/apps/procurement/views.py](../backend/apps/procurement/views.py)
- [backend/apps/procurement/signals.py](../backend/apps/procurement/signals.py)
- [backend/apps/resources/signals.py](../backend/apps/resources/signals.py)
- [backend/apps/requests/views.py](../backend/apps/requests/views.py)
- [backend/apps/decharge/views.py](../backend/apps/decharge/views.py)
- [backend/apps/decharge/signals.py](../backend/apps/decharge/signals.py)
- [backend/apps/returns/views.py](../backend/apps/returns/views.py)
- [backend/apps/alerts/tasks.py](../backend/apps/alerts/tasks.py)
- [frontend/src/App.jsx](../frontend/src/App.jsx)

## Missing Knowledge
- There is no single authoritative service layer document.
- Some task payloads and tool schemas are implicit in code rather than documented by contracts.
- Several old migration choices imply historical schema drift that is not summarized in one place.
- A number of helper scripts in the repo appear to be one-off operational utilities and are not explained inline.
