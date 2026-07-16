from datetime import timedelta
from pathlib import Path

import environ


BASE_DIR = Path(__file__).resolve().parents[2]

env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")


SECRET_KEY = env("SECRET_KEY")
DEBUG = env.bool("DEBUG", default=False)
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=[])


DJANGO_APPS = [
	"django.contrib.admin",
	"django.contrib.auth",
	"django.contrib.contenttypes",
	"django.contrib.sessions",
	"django.contrib.messages",
	"django.contrib.staticfiles",
]


THIRD_PARTY_APPS = [
	"corsheaders",
	"django_filters",
	"django_celery_beat",
	"django_celery_results",
	"drf_spectacular",
	"rest_framework",
	"rest_framework_simplejwt",
	"rest_framework_simplejwt.token_blacklist",
]


LOCAL_APPS = [
	"apps.users.apps.UsersConfig",
	"apps.resources.apps.ResourcesConfig",
	"apps.procurement.apps.ProcurementConfig",
	"apps.requests.apps.RequestsConfig",
	"apps.decharge.apps.DechargeConfig",
	"apps.returns.apps.ReturnsConfig",
	"apps.alerts.apps.AlertsConfig",
	"apps.reporting.apps.ReportingConfig",
	"apps.chat.apps.ChatConfig",
	"apps.core.apps.CoreConfig",
]


INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS


MIDDLEWARE = [
	"django.middleware.security.SecurityMiddleware",
	"whitenoise.middleware.WhiteNoiseMiddleware",
	"corsheaders.middleware.CorsMiddleware",
	"django.contrib.sessions.middleware.SessionMiddleware",
	"django.middleware.common.CommonMiddleware",
	"django.middleware.csrf.CsrfViewMiddleware",
	"django.contrib.auth.middleware.AuthenticationMiddleware",
	"django.contrib.messages.middleware.MessageMiddleware",
	"django.middleware.clickjacking.XFrameOptionsMiddleware",
	"apps.core.audit_middleware.AuditMiddleware",
	"apps.core.security_middleware.SecurityHeadersMiddleware",
]


ROOT_URLCONF = "config.urls"


TEMPLATES = [
	{
		"BACKEND": "django.template.backends.django.DjangoTemplates",
		"DIRS": [BASE_DIR / "templates"],
		"APP_DIRS": True,
		"OPTIONS": {
			"context_processors": [
				"django.template.context_processors.debug",
				"django.template.context_processors.request",
				"django.contrib.auth.context_processors.auth",
				"django.contrib.messages.context_processors.messages",
			],
		},
	},
]


WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"


DATABASES = {
	"default": env.db(
		"DATABASE_URL",
		default="sqlite:///db.sqlite3",
	),
}

if DATABASES["default"]["ENGINE"] == "django.db.backends.sqlite3":
	DATABASES["default"].setdefault("OPTIONS", {})["timeout"] = 20


AUTH_PASSWORD_VALIDATORS = [
	{
		"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
	},
	{
		"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
	},
	{
		"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
	},
	{
		"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
	},
]


LANGUAGE_CODE = "fr-fr"
TIME_ZONE = "Africa/Casablanca"
USE_I18N = True
USE_TZ = True


STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
	"default": {
		"BACKEND": "django.core.files.storage.FileSystemStorage",
	},
	"staticfiles": {
		"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
	},
}

MEDIA_URL = "/media/"
_media_root = Path(env("MEDIA_ROOT", default="media"))
MEDIA_ROOT = _media_root if _media_root.is_absolute() else BASE_DIR / _media_root

# ── AI Chat Assistant ─────────────────────────────────────────────────────────
LLM_BASE_URL = env("LLM_BASE_URL", default="https://api.groq.com/openai/v1")
LLM_API_KEY = env("LLM_API_KEY", default="")
LLM_MODEL = env("LLM_MODEL", default="llama-3.1-8b-instant")


DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "users.Utilisateur"


REST_FRAMEWORK = {
	"DEFAULT_AUTHENTICATION_CLASSES": (
		"apps.core.authentication.CookieJWTAuthentication",
	),
	"DEFAULT_PERMISSION_CLASSES": (
		"rest_framework.permissions.IsAuthenticated",
	),
	"DEFAULT_FILTER_BACKENDS": (
		"django_filters.rest_framework.DjangoFilterBackend",
	),
	"DEFAULT_RENDERER_CLASSES": (
		"djangorestframework_camel_case.render.CamelCaseJSONRenderer",
		"rest_framework.renderers.BrowsableAPIRenderer",
	),
	"DEFAULT_PARSER_CLASSES": (
		"djangorestframework_camel_case.parser.CamelCaseJSONParser",
		"djangorestframework_camel_case.parser.CamelCaseFormParser",
		"djangorestframework_camel_case.parser.CamelCaseMultiPartParser",
	),
	"DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
	"DEFAULT_PAGINATION_CLASS": "apps.core.pagination.HardCapPagination",
	"DEFAULT_THROTTLE_CLASSES": [
		"rest_framework.throttling.AnonRateThrottle",
		"rest_framework.throttling.UserRateThrottle",
		"rest_framework.throttling.ScopedRateThrottle",
	],
	"DEFAULT_THROTTLE_RATES": {
		"anon": "10/min",
		"user": "300/min",
		"login": "10/min",
		"upload": "5/min",
	},
}


SIMPLE_JWT = {
	"ACCESS_TOKEN_LIFETIME": timedelta(hours=8),
	"REFRESH_TOKEN_LIFETIME": timedelta(days=7),
	"USER_ID_FIELD": "id_utilisateur",
	"USER_ID_CLAIM": "user_id",
}


SPECTACULAR_SETTINGS = {
	"TITLE": "FMPDF API",
	"VERSION": "1.0.0",
}


CELERY_BROKER_URL = env("CELERY_BROKER_URL", default="redis://localhost:6379/0")
CELERY_RESULT_BACKEND = env("CELERY_RESULT_BACKEND", default="redis://localhost:6379/1")
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = TIME_ZONE


CORS_ALLOWED_ORIGINS = env.list(
	"CORS_ALLOWED_ORIGINS",
	default=["http://localhost:5173", "http://localhost:3000"],
)
# Required so the browser sends/stores the httpOnly auth cookies on
# cross-origin requests (dev: frontend on :5173, backend on :8000).
CORS_ALLOW_CREDENTIALS = True


EMAIL_BACKEND = env(
	"EMAIL_BACKEND",
	default="django.core.mail.backends.console.EmailBackend",
)
EMAIL_HOST = env("EMAIL_HOST", default="localhost")
EMAIL_PORT = env.int("EMAIL_PORT", default=25)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=False)
EMAIL_USE_SSL = env.bool("EMAIL_USE_SSL", default=False)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="webmaster@localhost")


DECHARGE_TEMPLATE_PATH = env(
	"DECHARGE_TEMPLATE_PATH",
	default=BASE_DIR / "templates" / "decharge" / "decharge_template.xlsx",
)

# Directory containing logo PNGs for the décharge PDF header.
# Place logo_left.png, logo_center.png, logo_right.png here.
DECHARGE_LOGO_DIR = env(
	"DECHARGE_LOGO_DIR",
	default=str(BASE_DIR / "static" / "decharge"),
)
