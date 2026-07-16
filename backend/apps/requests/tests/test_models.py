import pytest
from django.utils import timezone

from apps.requests.models import Demande
from apps.users.models import Role, Service, Utilisateur


def _make_service():
    svc, _ = Service.objects.get_or_create(nom_service="Service Test Demandes")
    return svc


def _make_chef(service):
    role, _ = Role.objects.get_or_create(nom_role="chef_service")
    user, _ = Utilisateur.objects.get_or_create(
        email="chef_demande_test@test.com",
        defaults={"nom_complet": "Chef Demande", "id_role": role, "id_service": service},
    )
    return user


@pytest.mark.django_db
class TestDemandeAutoNumber:
    def test_numero_generated_on_create(self):
        svc = _make_service()
        chef = _make_chef(svc)
        d = Demande.objects.create(id_chef_demandeur=chef, id_service=svc)
        year = timezone.localdate().year
        assert d.numero is not None
        assert d.numero.startswith(f"DEM-{year}-")

    def test_numero_sequential(self):
        svc = _make_service()
        chef = _make_chef(svc)
        d1 = Demande.objects.create(id_chef_demandeur=chef, id_service=svc)
        d2 = Demande.objects.create(id_chef_demandeur=chef, id_service=svc)
        seq1 = int(d1.numero.split("-")[-1])
        seq2 = int(d2.numero.split("-")[-1])
        assert seq2 == seq1 + 1

    def test_numero_zero_padded_to_4_digits(self):
        svc = _make_service()
        chef = _make_chef(svc)
        d = Demande.objects.create(id_chef_demandeur=chef, id_service=svc)
        seq_part = d.numero.split("-")[-1]
        assert len(seq_part) >= 4

    def test_explicit_numero_not_overwritten(self):
        svc = _make_service()
        chef = _make_chef(svc)
        d = Demande.objects.create(
            id_chef_demandeur=chef,
            id_service=svc,
            numero="DEM-MANUAL-9999",
        )
        assert d.numero == "DEM-MANUAL-9999"

    def test_default_statut_is_en_cours(self):
        svc = _make_service()
        chef = _make_chef(svc)
        d = Demande.objects.create(id_chef_demandeur=chef, id_service=svc)
        assert d.statut == "en_cours"
