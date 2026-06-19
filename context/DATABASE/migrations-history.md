# Migrations History

## What the migration trail shows
- `users`: custom identity model evolution, seeded hierarchy data, location and beneficiary expansion, soft delete, and dynamic types.
- `resources`: taxonomy cleanup, stock constraints, status renames, timestamp support, composite indexes, soft delete, and alert threshold support.
- `procurement`: repeated cleanup around staging item type fields, soft delete, rejection metadata, and category suggestions.
- `decharge`: signature cleanup, timestamp support, and decharge status evolution.
- `returns`: status vocabulary changes, timestamp support, and origin-link handling.
- `alerts`: notification content type support, audit refactor, and notification type changes.

## Risk Implications
- The schema has gone through several refactors, so old scripts or fixtures may still assume deprecated field names or choice values.
- New changes should be checked against migration history before reusing old field identifiers or status enums.
