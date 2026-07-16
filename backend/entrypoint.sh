#!/bin/sh
set -e
echo "Waiting for database..."
python manage.py migrate --noinput
echo "Migrations applied."

# Ensure the daily deadline-alert periodic task is registered in celery-beat.
# Idempotent (get_or_create); guarded so a concurrent race across the
# backend/worker/beat containers can never abort startup.
python manage.py setup_deadline_alerts || echo "setup_deadline_alerts skipped (already registered or race)."

if [ "$SEED_TEST_DATA" = "true" ]; then
    echo "SEED_TEST_DATA=true: seeding test users..."
    python manage.py create_test_users
fi

exec "$@"
