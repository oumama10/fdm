# Design Patterns

## Role-Based Access Control
- Permissions live in `users.Role`, `users.Permission`, and `users.RolePermission`, but the runtime gate is custom DRF permission classes in `core.permissions`.
- Object-level constraints are added in views for chef-owned demandes and decharges.

## Soft Delete
- `core.SoftDeleteModel` flips `actif` and stores timestamps instead of hard deleting lookup data.
- Some querysets use `all_objects` when inactive rows must be visible.

## Derived State on Save
- `MarcheBC.save()` calculates delivery dates and creates default `MarcheEtape` rows.
- `Decharge.save()` auto-generates the receipt number.
- `Demande.save()` auto-generates demand numbers under transaction lock.

## Signals for Cross-Model Synchronization
- Stock thresholds, alert cleanup, decharge state transitions, and retour side effects are propagated via signals.
- This keeps workflows coherent but makes side effects less obvious to new contributors.

## Async Job Offloading
- OCR/PDF extraction and PDF generation run on Celery queues.
- The code falls back to synchronous execution in some import paths when the broker is unavailable.

## Notification Deduplication
- `alerts.notification_service.create_notification()` suppresses duplicate notifications within a configurable window.
