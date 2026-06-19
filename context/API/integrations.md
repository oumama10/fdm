# Integrations

## Internal Integrations
- React frontend uses Axios and React Query against the DRF API.
- Notifications are emitted from several domain workflows and can link to frontend routes.
- The reporting API reads from the same models and signals that drive operations.

## External Integrations
- PostgreSQL or SQLite for storage.
- Redis for Celery broker and result backend.
- SMTP or console email backend depending on environment.
- External LLM endpoint configured by `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`.
- pdfplumber, openpyxl, and ReportLab for document processing.

## Error Handling
- Import extraction retries with backoff and can mark imports rejected after repeated failure.
- Decharge PDF generation retries and eventually notifies managers on exhaustion.
- Chat requests return a text error message if the model endpoint is unavailable or returns an unexpected payload.
