# Endpoints

## Auth and Users
- `POST /api/auth/login/`
- `POST /api/auth/refresh/`
- `POST /api/auth/logout/`
- `GET /api/auth/me/`
- `PATCH /api/auth/me/`
- `POST /api/auth/promote-admin/`
- `POST /api/auth/seed-personnel/`
- CRUD and read-only routes for utilisateurs, services, établissements, bâtiments, bénéficiaires, types, fournisseurs, roles, and journal-audit.

## Resources
- `GET/POST /api/resources/types/`
- `GET/POST /api/resources/categories/`
- `GET/POST /api/resources/sous-categories/`
- `GET/POST /api/resources/ressources/`
- `GET/POST /api/resources/stocks/` plus alias `/api/resources/stock/`
- `GET /api/resources/stock/summary/`
- `GET/POST /api/resources/instances/`
- `GET /api/resources/mouvements/`
- Custom threshold actions on resources and stock.

## Procurement
- `POST /api/procurement/import/direct/`
- `POST /api/procurement/import/manual/`
- `GET/POST /api/procurement/import/`
- `GET/POST /api/procurement/marches/`
- `GET/POST /api/procurement/staging/`
- `GET/POST /api/procurement/lots/`
- `POST /api/procurement/import/{id}/envoyer-gestionnaire/`
- `POST /api/procurement/marches/{id}/confirmer-reception/`
- `PATCH /api/procurement/marches/{id}/changer-etape/`
- `POST /api/procurement/marches/{id}/refuser/`

## Requests and Decharge
- `GET/POST /api/requests/demandes/`
- `POST /api/requests/demandes/{id}/valider/`
- `GET/POST /api/decharge/decharges/`
- `GET /api/decharge/decharges/{id}/download_pdf/`
- `GET /api/decharge/decharges/{id}/pdf/`
- `GET /api/decharge/decharges/{id}/types/`
- `POST /api/decharge/decharges/{id}/regenerate_pdf/`
- Nested signature routes under `/api/decharge/decharges/{decharge_pk}/signature/`

## Returns, Alerts, Reporting, Chat
- `GET/POST /api/returns/retours/`
- `POST /api/returns/retours/{id}/receptionner/`
- `POST /api/returns/retours/{id}/decision/`
- `GET/POST /api/alerts/alertes/`
- `PATCH /api/alerts/alertes/{id}/acquitter/`
- `GET /api/alerts/notifications/`, `/unread-count/`, `/mark-all-lu/`, `/{id}/lu/`
- Reporting endpoints for stock, demandes, decharges, retours, inventory, dashboard, and summary.
- `POST /api/chat/query/`
