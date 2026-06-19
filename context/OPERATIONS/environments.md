# Environments

## Development
- SQLite fallback is available when `DATABASE_URL` is absent.
- Console email backend is the default if SMTP is not configured.
- Celery can fall back to synchronous execution for some import paths when Redis is unavailable.

## Dockerized Development
- Uses Docker Compose with PostgreSQL, Redis, Django, Vite, Celery worker, and Celery beat.
- `docker-compose.dev.yml` improves hot reload behavior on Windows.

## Production Expectations
- PostgreSQL should be the primary database.
- Redis should be available for Celery queues.
- Email backend should be wired to a real SMTP relay.
- Media storage should be durable and backed up.
