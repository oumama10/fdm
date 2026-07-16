"""
Diagnostic for the 'Alertes marchés' feature.
Run: docker compose exec backend python manage.py shell < diag_alertes_marche.py
"""
from datetime import date

from django_celery_beat.models import PeriodicTask
from apps.procurement.models import MarcheBC
from apps.alerts.models import AlerteDelai, Notification, NotificationType
from apps.users.models import Utilisateur

today = date.today()
print("=" * 60)

# 1) Is the periodic task registered & enabled?
print("\n[1] Periodic tasks registered in celery-beat:")
for name, task, enabled in PeriodicTask.objects.values_list("name", "task", "enabled"):
    print(f"    - {name!r} -> {task} (enabled={enabled})")

# 2) Who receives in-app notifications? (only gestionnaire_magasin)
gest = Utilisateur.objects.filter(id_role__nom_role="gestionnaire_magasin", actif=True)
print(f"\n[2] Active gestionnaire_magasin users (get in-app alerts): {gest.count()}")
for u in gest:
    print(f"    - {u.email}")

# 3) Which marchés qualify, and which alert band are they in?
ALERT_THRESHOLDS = {"marche": (10, 5), "bon_commande": (3, 1)}
marches = MarcheBC.objects.filter(
    statut="en_attente_livraison", date_livraison_prevue__isnull=False,
).exclude(type_acquisition="donation")
print(f"\n[3] Candidate marchés (en_attente_livraison + date set, non-donation): {marches.count()}")
for m in marches:
    jr = (m.date_livraison_prevue - today).days
    w, c = ALERT_THRESHOLDS.get(m.type_acquisition, (10, 5))
    band = "overdue" if jr < 0 else "critique" if jr <= c else "warning" if jr <= w else "none"
    print(f"    - {m.reference} | {m.type_acquisition} | due {m.date_livraison_prevue} | {jr}j | band={band}")

# 4) Run the task now and see what it produces
print("\n[4] Running check_marche_deadlines() ...")
before_a = AlerteDelai.objects.count()
before_n = Notification.objects.filter(type=NotificationType.ALERTE_DELAI).count()
from apps.alerts.tasks import check_marche_deadlines
check_marche_deadlines()
after_a = AlerteDelai.objects.count()
after_n = Notification.objects.filter(type=NotificationType.ALERTE_DELAI).count()
print(f"    AlerteDelai rows:   {before_a} -> {after_a}")
print(f"    ALERTE_DELAI notifs:{before_n} -> {after_n}")
print(f"\n    Active alerts now: {AlerteDelai.objects.filter(acquitte=False).count()}")
print("=" * 60)
