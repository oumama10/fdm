from datetime import date
from urllib.parse import quote

from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver

from apps.alerts.models import NotificationType
from apps.alerts.notification_service import create_notification
from apps.resources.models import Stock, InstanceRessource, Ressource
from apps.users.models import Utilisateur


def generate_numero_inventaire():
    """
    Format : INV-{YYYY}-{XXXX}
    Exemple : INV-2026-0001, INV-2026-0042
    YYYY = année complète 4 chiffres
    XXXX = séquence 4 chiffres, reset chaque année
    """
    current_year = date.today().year
    yyyy = str(current_year)

    max_num = 0
    existing = InstanceRessource.objects.filter(
        numero_inventaire__startswith=f'INV-{yyyy}-'
    ).order_by('-numero_inventaire')

    if existing.exists():
        last = existing.first().numero_inventaire
        try:
            max_num = int(last.split('-')[-1])
        except (ValueError, IndexError):
            pass

    sequence = str(max_num + 1).zfill(4)
    return f'INV-{yyyy}-{sequence}'


@receiver(pre_save, sender=InstanceRessource)
def auto_generate_numero_inventaire(sender, instance, **kwargs):
    """Auto-generate inventory number if not provided."""
    if not instance.numero_inventaire or instance.numero_inventaire.strip() == '':
        instance.numero_inventaire = generate_numero_inventaire()


@receiver(pre_save, sender=Stock)
def cache_previous_stock_state(sender, instance, **kwargs):
    if not instance.pk:
        instance._previous_stock_state = None
        return

    instance._previous_stock_state = Stock.objects.filter(pk=instance.pk).values(
        "quantite_disponible",
        "seuil_alerte",
    ).first()


def _notify_gestionnaires_for_stock(stock_id: int) -> None:
    stock = Stock.objects.select_related("id_ressource").filter(pk=stock_id).first()
    if not stock or stock.seuil_alerte is None:
        return
    if not stock.id_ressource.actif:
        return  # article soft-deleted — never alert on it
    if stock.quantite_disponible > stock.seuil_alerte:
        return

    gestionnaires = Utilisateur.objects.filter(
        id_role__nom_role="gestionnaire_magasin",
        actif=True,
    )
    designation = stock.id_ressource.designation
    for gestionnaire in gestionnaires:
        create_notification(
            gestionnaire,
            NotificationType.ALERTE_STOCK,
            (
                f"Le stock de '{designation}' est descendu à "
                f"{stock.quantite_disponible} unité(s), "
                f"en dessous du seuil d'alerte ({stock.seuil_alerte})."
            ),
            content_object=stock,
            lien=f"/gestionnaire/stock?filter=alerte&search={quote(designation)}",
            window_minutes=1440,
        )

    if stock.quantite_disponible == 0:
        admins = Utilisateur.objects.filter(id_role__nom_role="admin", actif=True)
        for admin_user in admins:
            create_notification(
                admin_user,
                NotificationType.ALERTE_CRITIQUE,
                f"STOCK ÉPUISÉ : '{designation}' — quantité disponible : 0",
                content_object=stock,
                lien=f"/gestionnaire/stock?filter=alerte&search={quote(designation)}",
                window_minutes=1440,
            )


@receiver(post_save, sender=Stock)
def on_stock_bas(sender, instance, **kwargs):
    if instance.seuil_alerte is None:
        return
    if instance.quantite_disponible > instance.seuil_alerte:
        return

    previous = getattr(instance, "_previous_stock_state", None)
    if previous is None:
        # Stock row just created (e.g. via ensure_stock_for_consommable when an
        # article is created). At this point quantite_disponible is still the
        # default 0, before the initial quantity is applied, so this is not a real
        # stock "descent" — sending an alert here is a false positive.
        return
    if previous.get("seuil_alerte") is not None:
        previous_alert = previous["quantite_disponible"] <= previous["seuil_alerte"]
        current_alert = instance.quantite_disponible <= instance.seuil_alerte
        # Reaching 0 is its own escalation (STOCK ÉPUISÉ → admins), even if the
        # stock was already below the alert threshold before this save.
        just_epuise = (
            instance.quantite_disponible == 0
            and previous["quantite_disponible"] > 0
        )
        if previous_alert and current_alert and not just_epuise:
            return

    _notify_gestionnaires_for_stock(instance.id_stock)


@receiver(post_save, sender=Ressource)
def ensure_stock_for_consommable(sender, instance, **kwargs):
    if not instance.actif:
        # Article soft-deleted (SoftDeleteModel.delete() goes through save()):
        # purge its stock-alert notifications so users stop seeing alerts for
        # an article that no longer exists.
        from apps.alerts.signals import _delete_notifications  # noqa: PLC0415

        stock = Stock.objects.filter(id_ressource=instance).first()
        if stock:
            _delete_notifications(
                stock,
                notification_types=(
                    NotificationType.ALERTE_STOCK,
                    NotificationType.ALERTE_CRITIQUE,
                ),
                link_prefixes=("/gestionnaire/stock",),
            )
        return
    if instance.is_consommable:
        # Get or create stock, keeping seuil_alerte in sync
        stock, created = Stock.objects.get_or_create(
            id_ressource=instance,
            defaults={"seuil_alerte": instance.seuil_alerte}
        )
        if not created and stock.seuil_alerte != instance.seuil_alerte:
            stock.seuil_alerte = instance.seuil_alerte
            stock.save(update_fields=["seuil_alerte"])
