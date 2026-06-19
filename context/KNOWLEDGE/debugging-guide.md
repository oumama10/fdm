# Debugging Guide

## Start Narrow
- Reproduce the issue at the API endpoint or screen that owns the behavior.
- Check the model that stores the state, then the signal or task that mutates it.
- Inspect the related Celery queue if the workflow is asynchronous.

## Useful Debug Anchors
- `backend/apps/procurement/views.py` for import and receipt transitions.
- `backend/apps/requests/views.py` for validation and decharge creation.
- `backend/apps/decharge/signals.py` for signature side effects.
- `backend/apps/returns/views.py` and `backend/apps/returns/signals.py` for return state changes.
- `backend/apps/resources/signals.py` for stock alerts and instance generation.

## Failure Pattern Clues
- A 400 usually means a business rule or invalid workflow transition.
- A 403 usually means role gating failed.
- A missing notification often means the dedup window suppressed it or the create helper swallowed an exception.
