from .base import *


SECRET_KEY = env("SECRET_KEY")
DEBUG = False
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=[])

# ── HTTPS / HSTS ──────────────────────────────────────────────────────────────
# Django runs behind Nginx which terminates TLS; it sees plain HTTP internally.
# SECURE_PROXY_SSL_HEADER tells Django to trust the X-Forwarded-Proto header
# set by Nginx so it treats the original request as HTTPS.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Tell browsers to enforce HTTPS for 1 year (including subdomains).
# Only activate once TLS is confirmed working end-to-end.
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

# Prevent browsers from MIME-sniffing the content-type of responses.
SECURE_CONTENT_TYPE_NOSNIFF = True
