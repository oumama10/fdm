#!/bin/sh
set -e
echo "Waiting for database..."
python manage.py migrate --noinput
echo "Migrations applied."

if [ "$SEED_TEST_DATA" = "true" ]; then
    echo "SEED_TEST_DATA=true: seeding test users..."
    python manage.py create_test_users
fi

exec "$@"
