# Infrastructure

## Containers and Volumes
- PostgreSQL data is persisted in `postgres_data`.
- Media uploads and generated PDFs are persisted in `media_data`.
- Backend and worker containers mount the backend source tree for live reload in development.

## Environment Variables
- `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`
- `DATABASE_URL`
- `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`
- `CORS_ALLOWED_ORIGINS`
- `EMAIL_*` settings
- `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`

## Filesystem Dependencies
- Decharge templates and logos are expected in `backend/templates/decharge/` and `backend/static/decharge/`.
- Uploaded PDFs and Excel files live under the configured media root.
