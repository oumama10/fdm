# Monitoring

## What to Watch
- Celery worker health, especially `ocr`, `pdf`, and `alerts` queues.
- Import status stuck in `en_attente`, `en_revision`, or `brouillon`.
- Decharge PDFs missing on disk.
- Alert volume spikes, unread notifications, and email failures.
- Stock threshold warnings and negative stock prevention errors.

## Useful Signals
- `JournalAudit` for user-level action tracing.
- `Notification` backlog for operational noise.
- Movement history for unexplained quantity shifts.
- Reporting endpoints for dashboard drift.
