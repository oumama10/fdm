import pytest
from datetime import date, timedelta

from apps.procurement.models import MarcheBC, MarcheEtape


@pytest.mark.django_db
class TestMarcheBCDeliveryDate:
    def test_marche_gets_90_day_default_delay(self):
        m = MarcheBC.objects.create(
            reference="TEST-MARCHE-001",
            type_acquisition="marche",
            date_attribution=date.today(),
        )
        assert m.delai_reception_jours == 90
        assert m.date_livraison_prevue == date.today() + timedelta(days=90)

    def test_donation_gets_0_day_delay(self):
        m = MarcheBC.objects.create(
            reference="TEST-DON-001",
            type_acquisition="donation",
            date_attribution=date.today(),
        )
        assert m.delai_reception_jours == 0
        assert m.date_livraison_prevue == date.today()

    def test_bon_commande_uses_provided_delay(self):
        m = MarcheBC.objects.create(
            reference="TEST-BC-001",
            type_acquisition="bon_commande",
            date_attribution=date.today(),
            delai_reception_jours=30,
        )
        assert m.date_livraison_prevue == date.today() + timedelta(days=30)

    def test_bon_commande_without_delay_leaves_date_null(self):
        m = MarcheBC.objects.create(
            reference="TEST-BC-002",
            type_acquisition="bon_commande",
        )
        assert m.date_livraison_prevue is None

    def test_partial_save_recalculates_delivery_date(self):
        m = MarcheBC.objects.create(
            reference="TEST-MARCHE-002",
            type_acquisition="marche",
            date_attribution=date.today(),
        )
        new_attribution = date.today() + timedelta(days=10)
        m.date_attribution = new_attribution
        m.save(update_fields=["date_attribution"])
        m.refresh_from_db()
        assert m.date_livraison_prevue == new_attribution + timedelta(days=90)

    def test_non_trigger_partial_save_does_not_recalculate(self):
        m = MarcheBC.objects.create(
            reference="TEST-MARCHE-003",
            type_acquisition="marche",
            date_attribution=date.today(),
        )
        original_delivery = m.date_livraison_prevue
        m.marque = "Some Brand"
        m.save(update_fields=["marque"])
        m.refresh_from_db()
        assert m.date_livraison_prevue == original_delivery

    def test_default_etapes_created_on_save(self):
        m = MarcheBC.objects.create(
            reference="TEST-MARCHE-ETAPES",
            type_acquisition="marche",
        )
        assert MarcheEtape.objects.filter(id_marche=m).count() == 10

    def test_first_etape_is_complete(self):
        m = MarcheBC.objects.create(
            reference="TEST-MARCHE-ETAPES-2",
            type_acquisition="marche",
        )
        first = MarcheEtape.objects.get(id_marche=m, ordre=1)
        assert first.statut == "complete"
        assert first.nom_etape == "marche_cree"

    def test_remaining_etapes_are_en_attente(self):
        m = MarcheBC.objects.create(
            reference="TEST-MARCHE-ETAPES-3",
            type_acquisition="marche",
        )
        pending = MarcheEtape.objects.filter(id_marche=m, ordre__gt=1)
        assert all(e.statut == "en_attente" for e in pending)
