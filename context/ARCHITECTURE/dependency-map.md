# Dependency Map

## Backend App Dependencies
- `users` is the root identity module. Every other app references `users.Utilisateur`, `users.Role`, `users.Service`, or `users.Beneficiaire`.
- `resources` depends on `users` for location and service assignment, and on `procurement` / `decharge` / `requests` for business constraints.
- `procurement` depends on `users` for created-by and supplier linkage, on `resources` for classification and stock integration, and on `alerts` for notifications.
- `requests` depends on `users`, `resources`, `decharge`, and `alerts`.
- `decharge` depends on `requests`, `resources`, `users`, and `alerts`.
- `returns` depends on `resources`, `decharge`, `users`, and `alerts`.
- `alerts` depends on `users` and stores generic links to multiple models.
- `reporting` depends read-only on `resources`, `procurement`, `requests`, `decharge`, `returns`, and `alerts`.
- `chat` depends on `resources`-oriented tools and external LLM configuration.
- `core` provides shared permissions, pagination, audit middleware, and soft-delete primitives.

## Runtime Dependencies
- Django settings load from `.env` and fall back to SQLite and a console email backend when not configured.
- Celery uses Redis as broker/result backend and defines separate queues for OCR, PDF, and alerts.
- The frontend depends on the backend API, JWT auth, and the role model returned by `/api/auth/me/`.
