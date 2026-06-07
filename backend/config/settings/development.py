from .base import *


DEBUG = True
ALLOWED_HOSTS = ["*"]

# In local development without Docker/Redis, execute Celery tasks synchronously
# to avoid 1-minute broker connection timeouts.
CELERY_TASK_ALWAYS_EAGER = True

