# FAQ

## Why are there two SQLite databases in the workspace?
They appear to be local artifacts and should not be treated as canonical runtime data.

## Why does some code fall back to synchronous execution?
Some import and generation flows keep the app usable when Redis or Celery is unavailable.

## Why do notifications sometimes not appear twice?
Notification creation intentionally deduplicates repeated messages within a short time window.

## Why are there duplicate routes like `/auth/` and `/users/`?
The same users URL config is mounted twice to support auth-centric and admin-centric paths.

## Why does the frontend router contain placeholder role routes?
Those routes are present but not fully implemented; they are documented as unfinished surface area.
