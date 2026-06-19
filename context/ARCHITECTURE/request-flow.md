# Request Flow

## Authenticated API Request
1. React sends a request with JWT headers.
2. DRF authenticates using SimpleJWT.
3. Permission classes check the user's role.
4. The view filters the queryset for object ownership or role scope.
5. The serializer renders the response, usually in camelCase JSON.

## Import Flow
1. `POST /api/procurement/import/direct/` or `/manual/` creates a `MarcheBC` and an `ImportExcelBC`.
2. The upload path triggers Celery extraction.
3. Extraction populates `StagingItem` rows and sets import status.
4. Gestionnaire reviews staging rows and approves them.
5. Approved items create or reuse `Ressource`, then update `Stock` or `InstanceRessource` and `LotArticle`.

## Request-to-Decharge Flow
1. Chef submits a `Demande` and lines.
2. Gestionnaire validates or refuses it.
3. On approval, a `Decharge` is created and populated with lines.
4. PDF generation creates the official receipt document.
5. Signature confirmation updates `Decharge`, `Demande`, and notifications.
