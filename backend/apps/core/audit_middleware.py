import json
from threading import Thread

from django.core.serializers.json import DjangoJSONEncoder
from django.forms.models import model_to_dict
from django.urls import resolve

from apps.alerts.models import JournalAudit


class AuditMiddleware:
    AUDITED_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.method in self.AUDITED_METHODS:
            self._enrich_request(request)

        response = self.get_response(request)

        if request.method in self.AUDITED_METHODS:
            user = (
                request.user
                if getattr(request, "user", None) and request.user.is_authenticated
                else None
            )
            nouvelle_valeur = self._capture_nouvelle_valeur(request, response)

            Thread(
                target=self._write_audit_log,
                kwargs={
                    "user": user,
                    "action": request.method,
                    "path": request.path,
                    "ip_address": self._get_client_ip(request),
                    "user_agent": request.META.get("HTTP_USER_AGENT", "")[:500],
                    "content_type_id": getattr(request, "_audit_ct", None),
                    "object_id": getattr(request, "_audit_pk", None),
                    "ancienne_valeur": getattr(request, "_audit_before", None),
                    "nouvelle_valeur": nouvelle_valeur,
                },
                daemon=True,
            ).start()

        return response

    def _enrich_request(self, request):
        """
        Runs before the view. Resolves the URL to find the target model and PK,
        then captures before-state for mutating detail requests.
        Two extra DB queries on PATCH/PUT/DELETE to detail endpoints:
          1. ContentType lookup (cached by Django after first call)
          2. model.objects.get(pk=pk) for before-state
        """
        try:
            match = resolve(request.path)
            pk = match.kwargs.get("pk") or match.kwargs.get("id")
            if pk and hasattr(match.func, "cls"):
                view_cls = match.func.cls
                model = None
                if hasattr(view_cls, "queryset") and view_cls.queryset is not None:
                    model = view_cls.queryset.model
                elif hasattr(view_cls, "serializer_class"):
                    sc = view_cls.serializer_class
                    model = getattr(getattr(sc, "Meta", None), "model", None)
                if model is not None:
                    from django.contrib.contenttypes.models import ContentType
                    ct = ContentType.objects.get_for_model(model)
                    request._audit_ct = ct.id
                    request._audit_pk = int(pk)

                    if request.method in ("PATCH", "PUT", "DELETE"):
                        try:
                            obj = model.objects.get(pk=pk)
                            raw = model_to_dict(obj)
                            # DjangoJSONEncoder handles datetime, Decimal, UUID, etc.
                            request._audit_before = json.loads(
                                json.dumps(raw, cls=DjangoJSONEncoder)
                            )
                        except Exception:
                            pass
        except Exception:
            pass

    @staticmethod
    def _capture_nouvelle_valeur(request, response):
        """Reads the response body for POST/PATCH/PUT — runs AFTER the view."""
        if request.method in ("POST", "PATCH", "PUT") and response.status_code in (200, 201):
            try:
                return json.loads(response.content)
            except Exception:
                pass
        return None

    @staticmethod
    def _get_client_ip(request):
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            return x_forwarded_for.split(",")[0].strip()
        return request.META.get("REMOTE_ADDR")

    @staticmethod
    def _write_audit_log(
        user, action, path, ip_address, user_agent,
        content_type_id, object_id, ancienne_valeur, nouvelle_valeur,
    ):
        try:
            JournalAudit.objects.create(
                id_utilisateur=user,
                type_action=f"{action} {path}"[:100],
                adresse_ip=ip_address,
                user_agent=user_agent,
                content_type_id=content_type_id,
                id_enregistrement_cible=object_id,
                ancienne_valeur=ancienne_valeur,
                nouvelle_valeur=nouvelle_valeur,
            )
        except Exception:
            pass
