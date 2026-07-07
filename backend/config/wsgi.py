"""WSGI config for FMPDF project."""
import os
from pathlib import Path

import environ
from django.core.wsgi import get_wsgi_application

# Read .env before resolving DJANGO_SETTINGS_MODULE — see manage.py for why.
environ.Env.read_env(Path(__file__).resolve().parent.parent / ".env")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.production")

application = get_wsgi_application()
