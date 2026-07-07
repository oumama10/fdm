from django.conf import settings
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import LoginSerializer, UserMeSerializer


ACCESS_COOKIE_NAME = "access_token"
REFRESH_COOKIE_NAME = "refresh_token"

_COOKIE_KWARGS = {
    "httponly": True,
    "secure": not settings.DEBUG,
    "samesite": "Lax",
    "path": "/",
}


def _set_access_cookie(response, access_token):
    response.set_cookie(
        ACCESS_COOKIE_NAME,
        access_token,
        max_age=int(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds()),
        **_COOKIE_KWARGS,
    )


def _set_auth_cookies(response, access_token, refresh_token):
    _set_access_cookie(response, access_token)
    response.set_cookie(
        REFRESH_COOKIE_NAME,
        refresh_token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        **_COOKIE_KWARGS,
    )


def _clear_auth_cookies(response):
    response.delete_cookie(ACCESS_COOKIE_NAME, path="/", samesite="Lax")
    response.delete_cookie(REFRESH_COOKIE_NAME, path="/", samesite="Lax")


class LoginView(APIView):
    # Must not depend on an existing access_token cookie being valid — the
    # browser sends it automatically on every request, and a stale/expired
    # one would otherwise 401 this endpoint before login credentials are
    # even checked, blocking re-login entirely.
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        data = dict(serializer.validated_data)
        access_token = data.pop("access_token")
        refresh_token = data.pop("refresh_token")

        response = Response(data, status=status.HTTP_200_OK)
        _set_auth_cookies(response, access_token, refresh_token)
        return response


class RefreshView(APIView):
    # Same reasoning as LoginView — the whole point of this endpoint is to
    # renew an expired access token, so it must not require one to already
    # be valid.
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        refresh_token = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if not refresh_token:
            return Response(
                {"detail": "Refresh token manquant."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = TokenRefreshSerializer(data={"refresh": refresh_token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError:
            response = Response(
                {"detail": "Token invalide ou expiré."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            _clear_auth_cookies(response)
            return response

        response = Response({"detail": "Token rafraîchi."}, status=status.HTTP_200_OK)
        _set_access_cookie(response, serializer.validated_data["access"])
        return response


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if refresh_token:
            try:
                RefreshToken(refresh_token).blacklist()
            except TokenError:
                pass

        response = Response(status=status.HTTP_204_NO_CONTENT)
        _clear_auth_cookies(response)
        return response


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_user_with_hierarchy(self, request):
        """Re-fetch the user with hierarchy joins for the serializer."""
        from .models import Utilisateur  # noqa: PLC0415
        return Utilisateur.objects.select_related(
            "id_role", "id_service__id_batiment__id_etablissement"
        ).get(pk=request.user.pk)

    def get(self, request):
        user = self._get_user_with_hierarchy(request)
        return Response(UserMeSerializer(user).data, status=status.HTTP_200_OK)

    def patch(self, request):
        from .models import Service  # noqa: PLC0415

        user = request.user
        data = request.data or {}
        # Only allow updating safe profile fields
        allowed = {"nom_complet", "titre_poste"}
        updated = []
        for field in allowed:
            if field in data:
                setattr(user, field, str(data[field]).strip()[:200])
                updated.append(field)

        # Handle service change (cascading: sets bâtiment & établissement)
        svc_id = data.get("id_service")
        if svc_id is not None:
            try:
                svc = Service.objects.select_related("id_batiment__id_etablissement").get(pk=svc_id)
                user.id_service = svc
                updated.append("id_service_id")
            except Service.DoesNotExist:
                pass

        if updated:
            user.save(update_fields=updated)
        user = self._get_user_with_hierarchy(request)
        return Response(UserMeSerializer(user).data, status=status.HTTP_200_OK)
