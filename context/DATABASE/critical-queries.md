# Critical Queries

## Stock and Inventory
- Available stock by resource, with alert threshold and search filters.
- Low-stock view filtered by `seuil_alerte` and `quantite_disponible <= seuil`.
- Asset inventory grouped by status and service.

## Procurement
- Imports filtered by `statut_import` and scope (`a_envoyer`, `extraites`).
- Markets filtered by acquisition type and visible status.
- Pending staging items for gestionnaire review.

## Requests and Decharges
- Chef-owned demandes only.
- Decharges with signature state and delivery completion.
- Request line aggregation for delivered vs agreed quantities.

## Reporting
- Monthly counts of movements, demandes, decharges, returns, and alerts.
- KPI snapshots for dashboard tiles.
