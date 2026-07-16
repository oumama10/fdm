import uuid
import pytest

# DRF ≤ 3.17 references `requests.packages.urllib3` which was removed in
# urllib3 2.0.  Restore the shim so `from rest_framework.test import APIClient`
# works without patching the installed package.
import requests as _requests
import urllib3 as _urllib3
if not hasattr(_requests, "packages"):
    class _Packages:
        urllib3 = _urllib3
    _requests.packages = _Packages()


@pytest.fixture
def api_client():
    from rest_framework.test import APIClient
    return APIClient()


def _make_role(role_name):
    from apps.users.models import Role
    role, _ = Role.objects.get_or_create(nom_role=role_name)
    return role


def _make_service(name="Service Test"):
    from apps.users.models import Service
    service, _ = Service.objects.get_or_create(nom_service=name)
    return service


@pytest.fixture
def make_user(db):
    def _inner(role_name="gestionnaire_magasin", email=None, password="testpass123"):
        from apps.users.models import Utilisateur
        role = _make_role(role_name)
        if email is None:
            email = f"{uuid.uuid4().hex[:8]}@test.com"
        return Utilisateur.objects.create_user(
            email=email,
            password=password,
            nom_complet="Test User",
            id_role=role,
        )
    return _inner


@pytest.fixture
def gestionnaire(make_user):
    return make_user("gestionnaire_magasin", "gestionnaire@test.com")


@pytest.fixture
def chef(make_user):
    return make_user("chef_service", "chef@test.com")


@pytest.fixture
def service(db):
    return _make_service()
