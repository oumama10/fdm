#!/bin/sh
set -e
echo "Waiting for database..."
python manage.py migrate --noinput
echo "Migrations applied."

if [ "$DEBUG" = "True" ] || [ "$DEBUG" = "true" ] || [ "$DEBUG" = "1" ]; then
    echo "DEBUG mode detected, seeding test users..."
    python manage.py create_test_users
fi

exec "$@"
