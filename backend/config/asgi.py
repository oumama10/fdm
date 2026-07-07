"""ASGI config for FMPDF project."""
import os
from pathlib import Path

import environ
from django.core.asgi import get_asgi_application

# Read .env before resolving DJANGO_SETTINGS_MODULE — see manage.py for why.
environ.Env.read_env(Path(__file__).resolve().parent.parent / ".env")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.production")

application = get_asgi_application()
