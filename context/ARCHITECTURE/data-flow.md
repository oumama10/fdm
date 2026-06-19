# Data Flow

## Procurement Data Flow
- Input: uploaded PDF/XLSX or manual document lines.
- Parse: `Extractor` normalizes header metadata and line items.
- Stage: `StagingItem` holds reviewable data and classification hints.
- Materialize: approved rows create `Ressource`, `Stock`, `InstanceRessource`, `LotArticle`, and `MouvementStock`.

## Inventory Data Flow
- `Stock` tracks consommables as a quantity ledger.
- `InstanceRessource` tracks each bien inventaire as an addressable asset.
- `MouvementStock` records every input/output/return/rebut event for reporting.

## Request Data Flow
- `Demande` rows capture requested quantities.
- `Decharge` rows capture delivered quantities and assets.
- `SignatureDecharge` records the completion gate for delivery finalization.

## Notification Data Flow
- Event occurs in a view, signal, or task.
- `create_notification` deduplicates by recipient, type, content object, and time window.
- Notifications optionally link back to the originating object and page path.
