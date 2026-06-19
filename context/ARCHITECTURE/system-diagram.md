# System Diagram

```mermaid
flowchart LR
  U[User / Role-based SPA] -->|JWT + API calls| API[Django REST API]
  API --> AUTH[users app]
  API --> PROC[procurement app]
  API --> RES[resources app]
  API --> REQ[requests app]
  API --> DCH[decharge app]
  API --> RET[returns app]
  API --> ALT[alerts app]
  API --> RPT[reporting app]
  API --> CHAT[chat app]
  PROC --> CEL[Celery workers]
  DCH --> CEL
  ALT --> CEL
  CEL --> DB[(PostgreSQL / SQLite)]
  API --> DB
  API --> MAIL[Email backend]
  CHAT --> LLM[External LLM endpoint]
  API --> MEDIA[(Media files)]
  CEL --> MEDIA
```

## Interpretation
- API requests are mostly synchronous except document extraction, PDF generation, and scheduled alerting.
- Media files include uploaded documents and generated PDFs.
- The chat assistant is not a separate service; it is an API endpoint that calls an external LLM and backend tools.
