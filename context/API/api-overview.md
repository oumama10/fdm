# API Overview

The API is a DRF application mounted under `/api/` with role-gated endpoints and an OpenAPI schema.

## Surface Characteristics
- Authentication is JWT-based.
- JSON responses are camelCase through the configured renderer/parser pair.
- Most endpoints are organized per Django app and use DRF viewsets.
- Several endpoints expose custom actions for workflow transitions rather than forcing those transitions through generic CRUD.

## Main API Groups
- `/api/auth/` and `/api/users/`: login, refresh, logout, profile, roles, master data, and audit logs.
- `/api/resources/`: taxonomy, resources, stock, instances, and movement history.
- `/api/procurement/`: market records, imports, staging review, and lot items.
- `/api/requests/`: demandes.
- `/api/decharge/`: decharges and signatures.
- `/api/returns/`: returns and manager decisions.
- `/api/alerts/`: alerts and notifications.
- `/api/reporting/`: dashboard, KPIs, and time-series aggregations.
- `/api/chat/`: single AI assistant query endpoint.

## Request/Response Conventions
- List endpoints typically support query filtering and pagination.
- Write endpoints often return the newly saved object or a compact status response.
- Invalid workflow transitions return 400 with a descriptive `detail` payload.
- Permission failures usually appear as 403, while ownership mismatches can surface as 404 in some object-level paths.
