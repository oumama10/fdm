# Incident Playbook

## Celery Outage
1. Confirm Redis and worker containers are running.
2. Requeue or re-trigger failed imports and PDF generations.
3. Check whether tasks were marked rejected after max retries.

## Database Incident
1. Stop write traffic if corruption is suspected.
2. Restore the last known good backup in non-development environments.
3. Re-run migrations only after schema integrity is verified.

## Email Failure
1. Confirm SMTP or console backend settings.
2. Check whether notifications are still being created even if email delivery failed.
3. Retry emails only after the backend is fixed.

## LLM / Chat Incident
1. Verify `LLM_BASE_URL` and `LLM_API_KEY`.
2. Confirm tool handlers still match the schemas in `apps/chat/tools.py`.
3. Disable the endpoint or return a graceful fallback if the provider is unavailable.
