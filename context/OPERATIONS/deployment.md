# Deployment

## Local / Development
- Run backend, frontend, Redis, PostgreSQL, and Celery via Docker Compose or separate local processes.
- `docker-compose.dev.yml` enables polling-based file watching on Windows/WSL2.

## Runtime Topology
- Backend container exposes Django on `8000`.
- Frontend container exposes Vite on `5173`.
- PostgreSQL runs as `db`.
- Redis runs as the Celery broker.
- Celery worker and beat run in separate containers.

## Deployment Sequence
1. Build images.
2. Start `db` and `redis`.
3. Start backend and frontend.
4. Run migrations.
5. Seed users or reference data if needed.
6. Start Celery worker and beat.

## Failure Recovery
- If the database is inconsistent, restore from backup or reset only in development.
- If Celery is down, imports and PDFs may stall until workers recover.
- If media files disappear, PDFs and uploads will need to be regenerated or restored from the volume.
