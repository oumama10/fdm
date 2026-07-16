"""
End-to-end diagnostic for stock alerts ('alerte stock' notifications + 'Stock bas' tab).
Run: docker compose exec backend python manage.py shell < diag_stock_alertes.py
"""
from django.db.models import F

from apps.alerts.models import Notification, NotificationType
from apps.resources.models import Ressource, Stock, TypeArticle
from apps.resources.services import decrement_stock
from apps.users.models import Utilisateur

DESIG = "TEST-DIAG-STOCK-ALERTE"
ok = True


def notif_count(stock, ntype):
    return Notification.objects.filter(
        type=ntype, objet_id=stock.pk,
        content_type__model="stock",
    ).count()


def check(label, cond):
    global ok
    status = "PASS" if cond else "FAIL"
    if not cond:
        ok = False
    print(f"  [{status}] {label}")


print("=" * 64)

# ── Pre-flight ──────────────────────────────────────────────────────────
# Hard-delete leftovers from prior runs (bypasses the soft-delete manager)
Ressource.all_objects.filter(designation__startswith="TEST-D").delete()
type_conso = TypeArticle.objects.filter(nom_categorie="consommable").first()
gest = Utilisateur.objects.filter(id_role__nom_role="gestionnaire_magasin", actif=True)
admins = Utilisateur.objects.filter(id_role__nom_role="admin", actif=True)
print(f"[0] gestionnaires={gest.count()}  admins={admins.count()}  type_conso={type_conso}")

# ── 1. Create article (the original bug scenario) ───────────────────────
print("\n[1] Create new consommable article, seuil_alerte=2 (simulates 'Nouvel article')")
r = Ressource.objects.create(designation=DESIG, id_type=type_conso, seuil_alerte=2)
stock = Stock.objects.get(id_ressource=r)
check("Stock auto-created with qty 0", stock.quantite_disponible == 0)
check("NO false 'descendu a 0' notification on creation",
      notif_count(stock, NotificationType.ALERTE_STOCK) == 0)

# ── 2. Initial quantity applied (as the serializer does) ────────────────
print("\n[2] Apply initial quantity = 5 (serializer path)")
stock.quantite_disponible = 5
stock.save(update_fields=["quantite_disponible"])
check("still no notification (5 > seuil 2)",
      notif_count(stock, NotificationType.ALERTE_STOCK) == 0)

# ── 3. Real descent below threshold: 5 -> 1 ─────────────────────────────
print("\n[3] decrement_stock 4 units: 5 -> 1 (crosses seuil 2)")
decrement_stock(r.pk, 4, None, None)
stock.refresh_from_db()
n_alerte = notif_count(stock, NotificationType.ALERTE_STOCK)
check(f"ALERTE_STOCK sent to each gestionnaire (got {n_alerte}, want {gest.count()})",
      n_alerte == gest.count())
check("no ALERTE_CRITIQUE yet (qty=1, not 0)",
      notif_count(stock, NotificationType.ALERTE_CRITIQUE) == 0)

# ── 4. 'Stock bas' tab query (GET /resources/stock/?alerte=true) ────────
print("\n[4] 'Stock bas' tab queryset")
tab = Stock.objects.filter(seuil_alerte__isnull=False,
                           quantite_disponible__lte=F("seuil_alerte"))
check("article appears in Stock bas tab", tab.filter(pk=stock.pk).exists())

# ── 5. Gradual descent to zero: 1 -> 0 ──────────────────────────────────
print("\n[5] decrement_stock 1 unit: 1 -> 0 (stock epuise)")
decrement_stock(r.pk, 1, None, None)
stock.refresh_from_db()
n_crit = notif_count(stock, NotificationType.ALERTE_CRITIQUE)
check(f"STOCK EPUISE (ALERTE_CRITIQUE) sent to each admin (got {n_crit}, want {admins.count()})",
      n_crit == admins.count())
check("gestionnaire ALERTE_STOCK deduplicated, not resent (24h window)",
      notif_count(stock, NotificationType.ALERTE_STOCK) == gest.count())

# ── 6. Messages produced ────────────────────────────────────────────────
print("\n[6] Notifications produced for this stock:")
for n in Notification.objects.filter(objet_id=stock.pk, content_type__model="stock"):
    print(f"    [{n.type} -> {n.destinataire.email}] {n.message}")

# ── 7. Delete article from UI = SOFT delete (actif=False) ───────────────
print("\n[7] Soft-delete article (what the UI 'supprimer' does)")
r.delete()  # SoftDeleteModel.delete() -> actif=False + save()
left = Notification.objects.filter(objet_id=stock.pk, content_type__model="stock",
                                   type__in=[NotificationType.ALERTE_STOCK,
                                             NotificationType.ALERTE_CRITIQUE]).count()
check("stock-alert notifications purged on article soft-delete", left == 0)
tab = Stock.objects.filter(id_ressource__actif=True,
                           seuil_alerte__isnull=False,
                           quantite_disponible__lte=F("seuil_alerte"))
check("deleted article no longer in Stock bas tab", not tab.filter(pk=stock.pk).exists())

# ── 8. Hard cleanup ──────────────────────────────────────────────────────
print("\n[8] Hard cleanup")
Ressource.all_objects.filter(designation__startswith="TEST-D").delete()
check("test data fully removed",
      not Ressource.all_objects.filter(designation=DESIG).exists())

print("\n" + ("ALL CHECKS PASSED" if ok else ">>> SOME CHECKS FAILED <<<"))
print("=" * 64)
