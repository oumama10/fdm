# ADR 003: Use Celery for Long-Running Work

## Context
Document extraction, PDF generation, and deadline monitoring are not suitable for blocking HTTP requests.

## Decision
Use Celery with Redis queues for OCR, PDF, and alerts. Keep a limited synchronous fallback for some import paths to preserve local usability.

## Alternatives
- Run everything synchronously
- Use only cron jobs
- Use an external workflow engine

## Consequences
- Pro: heavy work does not block the API.
- Pro: retry and scheduling are supported.
- Con: the system has more moving parts and requires queue observability.
