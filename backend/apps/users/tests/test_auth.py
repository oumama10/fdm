import pytest
from rest_framework import status
from rest_framework.test import APIClient

from apps.users.models import Role, Utilisateur


def _create_user(email, password, role_name="gestionnaire_magasin"):
    role, _ = Role.objects.get_or_create(nom_role=role_name)
    return Utilisateur.objects.create_user(
        email=email,
        password=password,
        nom_complet="Auth Test User",
        id_role=role,
    )


@pytest.mark.django_db
class TestLoginEndpoint:
    def test_valid_credentials_return_200(self):
        _create_user("login_ok@test.com", "goodpass123")
        client = APIClient()
        resp = client.post("/api/auth/login/", {
            "email": "login_ok@test.com",
            "password": "goodpass123",
        }, format="json")
        assert resp.status_code == status.HTTP_200_OK

    def test_login_sets_httponly_access_cookie(self):
        _create_user("cookie@test.com", "cookiepass")
        client = APIClient()
        resp = client.post("/api/auth/login/", {
            "email": "cookie@test.com",
            "password": "cookiepass",
        }, format="json")
        assert "access_token" in resp.cookies
        assert resp.cookies["access_token"]["httponly"]

    def test_login_sets_httponly_refresh_cookie(self):
        _create_user("cookie2@test.com", "cookiepass2")
        client = APIClient()
        resp = client.post("/api/auth/login/", {
            "email": "cookie2@test.com",
            "password": "cookiepass2",
        }, format="json")
        assert "refresh_token" in resp.cookies
        assert resp.cookies["refresh_token"]["httponly"]

    def test_wrong_password_returns_error(self):
        _create_user("wrong@test.com", "correctpass")
        client = APIClient()
        resp = client.post("/api/auth/login/", {
            "email": "wrong@test.com",
            "password": "wrongpass",
        }, format="json")
        assert resp.status_code in (status.HTTP_400_BAD_REQUEST, status.HTTP_401_UNAUTHORIZED)

    def test_inactive_user_cannot_login(self):
        user = _create_user("inactive@test.com", "inactivepass")
        user.actif = False
        user.save(update_fields=["actif"])
        client = APIClient()
        resp = client.post("/api/auth/login/", {
            "email": "inactive@test.com",
            "password": "inactivepass",
        }, format="json")
        assert resp.status_code in (status.HTTP_400_BAD_REQUEST, status.HTTP_401_UNAUTHORIZED)


@pytest.mark.django_db
class TestMeEndpoint:
    def test_authenticated_returns_user_data(self):
        user = _create_user("me@test.com", "mepass", "chef_service")
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.get("/api/users/me/")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data["email"] == "me@test.com"

    def test_unauthenticated_returns_401(self):
        client = APIClient()
        resp = client.get("/api/users/me/")
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_response_contains_role(self):
        user = _create_user("role_me@test.com", "rolepass", "gestionnaire_magasin")
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.get("/api/users/me/")
        assert resp.status_code == status.HTTP_200_OK
        # UserMeSerializer exposes role as a plain string field named "role"
        role = resp.data.get("role")
        assert role is not None
        assert role == "gestionnaire_magasin"


@pytest.mark.django_db
class TestLogoutEndpoint:
    def test_logout_returns_204(self):
        user = _create_user("logout@test.com", "logoutpass")
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post("/api/auth/logout/")
        assert resp.status_code == status.HTTP_204_NO_CONTENT

    def test_unauthenticated_logout_returns_401(self):
        client = APIClient()
        resp = client.post("/api/auth/logout/")
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
class TestDuplicateLoginEndpointRemoved:
    def test_users_login_url_does_not_exist(self):
        """Confirms the duplicate /api/users/login/ endpoint was removed."""
        client = APIClient()
        resp = client.post("/api/users/login/", {
            "email": "x@x.com",
            "password": "x",
        }, format="json")
        assert resp.status_code == status.HTTP_404_NOT_FOUND
