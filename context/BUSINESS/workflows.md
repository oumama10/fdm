# Workflows

## 1. Import and Classification Workflow
1. Service financière uploads a PDF or Excel document, or enters a manual import.
2. Backend creates `MarcheBC` and `ImportExcelBC`.
3. Celery extracts header metadata and line items.
4. `StagingItem` rows are created with suggested type/category hints.
5. Gestionnaire classifies, approves, or rejects each row.
6. Approved rows materialize into stock entries or asset instances.
7. The import and market transition to a receipt-complete state when all pending items are resolved.

## 2. Demande to Decharge Workflow
1. Chef submits a demande for one service.
2. Gestionnaire validates, partially validates, refuses, or marks as in-instance.
3. On acceptance, a `Decharge` is created and populated with lines.
4. PDF generation stores the official receipt and seeds signature tracking.
5. The manager confirms signature, which finalizes the delivery and updates request quantities.

## 3. Return Workflow
1. User submits a return referencing an asset.
2. Manager receives the return or directly decides repair/reassign/scrap.
3. Instance state is updated and a movement row is written.
4. Notifications are emitted to the original requester or relevant managers.

## 4. Alert Workflow
1. Celery Beat executes deadline checks.
2. Overdue or soon-due marchés create or refresh `AlerteDelai`.
3. Notifications and emails are sent to the operational audience.
