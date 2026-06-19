# Component Map

## `users`
- Purpose: authentication, role model, services, beneficiaries, locations, suppliers, audit trail.
- Responsibilities: JWT login/logout/me, object ownership checks, role selection, master data CRUD.
- Dependencies: `core.permissions`, `alerts.JournalAudit`, `requests`, `decharge`, `procurement`.
- Entry points: [backend/apps/users/urls.py](../../backend/apps/users/urls.py), [backend/apps/users/views.py](../../backend/apps/users/views.py), [backend/apps/users/views_auth.py](../../backend/apps/users/views_auth.py).
- Exit points: querysets consumed by all other apps; admin and reporting screens.
- Failure points: incorrect role assignment, profile updates that do not cascade cleanly to service hierarchy.

## `resources`
- Purpose: inventory taxonomy, stock, instances, and movement ledger.
- Responsibilities: keep consommable stock and bien inventaire instance states consistent.
- Dependencies: `procurement.LotArticle`, `decharge.LigneDecharge`, `requests`, `returns`.
- Entry points: [backend/apps/resources/urls.py](../../backend/apps/resources/urls.py), [backend/apps/resources/views.py](../../backend/apps/resources/views.py), [backend/apps/resources/services.py](../../backend/apps/resources/services.py).
- Exit points: stock dashboard, reporting, return and demand workflows.
- Failure points: mismatched stock totals, invalid instance creation for consommables, stale thresholds.

## `procurement`
- Purpose: document import and market lifecycle.
- Responsibilities: upload validation, OCR/text extraction, staging review, lot creation, market receipt state.
- Dependencies: `resources`, `users`, `alerts`, Celery tasks, file storage, openpyxl/pdfplumber.
- Entry points: [backend/apps/procurement/urls.py](../../backend/apps/procurement/urls.py), [backend/apps/procurement/views.py](../../backend/apps/procurement/views.py), [backend/apps/procurement/tasks](../../backend/apps/procurement/tasks).
- Exit points: stocks, instances, alerts, notifications, reporting.
- Failure points: extraction errors, duplicate references, classification gaps, race conditions around auto-generated references.

## `requests` and `decharge`
- Purpose: demande lifecycle, decharge issuance, signature lifecycle.
- Responsibilities: enforce chef ownership, consume stock on validation, issue decharge PDFs, track signatures.
- Dependencies: `resources`, `users`, `alerts`, Celery PDF task.
- Entry points: [backend/apps/requests/urls.py](../../backend/apps/requests/urls.py), [backend/apps/decharge/urls.py](../../backend/apps/decharge/urls.py).
- Exit points: delivery confirmation, notifications, reporting.
- Failure points: unbalanced quantity state, missing signatures, idempotency violations.

## `returns`, `alerts`, `reporting`, `chat`, `core`
- Purpose: post-delivery feedback loops, notifications, analytics, LLM chat, and shared infrastructure.
- Entry points: respective app URLs and Celery signal hooks.
- Exit points: notifications, dashboards, and diagnostic outputs.
- Failure points: alert storms, failed email delivery, external LLM/network issues, weak access control on shared utilities.
