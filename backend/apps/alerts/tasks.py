import logging
from datetime import date

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.template.loader import render_to_string

from apps.alerts.email_utils import send_alert_email
from apps.alerts.models import AlerteDelai, JournalAudit, Notification, NotificationType
from apps.alerts.notification_service import create_notification
from config.celery import app
from apps.procurement.models import MarcheBC
from apps.users.models import Utilisateur

logger = logging.getLogger(__name__)


def _send_alert_email_safe(to_emails, subject, context):
    """Send the alert email; never let an email failure abort the task."""
    try:
        send_alert_email(to_emails, subject, context)
    except Exception:
        logger.exception("Failed to send deadline alert email: %s", subject)


def _acquit_stale_alertes(marche, *, keep_niveau, keep_penalite):
    """
    Acknowledge any still-active alert for *marche* that isn't the current
    target level. Prevents a single marché from accumulating stale rows
    (e.g. a leftover 'warning' after it has escalated to 'critique').
    """
    AlerteDelai.objects.filter(
        id_marche=marche,
        acquitte=False,
    ).exclude(
        niveau_alerte=keep_niveau,
        penalite_applicable=keep_penalite,
    ).update(acquitte=True)


@app.task(queue="alerts")
def check_marche_deadlines():
    """
    Periodic task that checks procurement delivery deadlines and creates
    alerts based on the acquisition type:
      - marché        → warning at 10 days, critique at 5 days
      - bon_commande  → warning at 3 days,  critique at 1 day
      - donation      → no deadline alerts (immediate delivery)
    """
    today = date.today()
    gestionnaires = Utilisateur.objects.filter(id_role__nom_role="gestionnaire_magasin", actif=True)
    financiers = Utilisateur.objects.filter(id_role__nom_role="service_financiere", actif=True)
    destinataires_gest = list(gestionnaires.values_list("email", flat=True))
    destinataires_fin = list(financiers.values_list("email", flat=True))
    destinataires_all = list(set(destinataires_gest + destinataires_fin))

    # Alert thresholds per type: (warning_days, critique_days)
    ALERT_THRESHOLDS = {
        "marche":       (10, 5),
        "bon_commande": (3,  1),
    }

    marches = MarcheBC.objects.filter(
        statut="en_attente_livraison",
        date_livraison_prevue__isnull=False,
    ).exclude(type_acquisition="donation")

    for marche in marches:
        jours_restants = (marche.date_livraison_prevue - today).days
        warning_days, critique_days = ALERT_THRESHOLDS.get(
            marche.type_acquisition, (10, 5)
        )
        type_label = "marché" if marche.type_acquisition == "marche" else "bon de commande"
        alerte_kwargs = {"id_marche": marche}

        if jours_restants < 0:
            # ── Overdue ──
            AlerteDelai.objects.get_or_create(
                niveau_alerte="critique",
                penalite_applicable=True,
                acquitte=False,
                defaults={"date_echeance": marche.date_livraison_prevue, **alerte_kwargs},
                **alerte_kwargs
            )
            _acquit_stale_alertes(marche, keep_niveau="critique", keep_penalite=True)
            for user in gestionnaires:
                create_notification(
                    user,
                    NotificationType.ALERTE_DELAI,
                    f"Le {type_label} {marche.reference} a dépassé son délai "
                    f"de livraison de {abs(jours_restants)} jour(s).",
                    content_object=marche,
                    lien=f"/gestionnaire/marches/{marche.pk}",
                )
            subject = f"[FMPDF] URGENCE: Délai dépassé — {marche.reference}"
            context = {"marche": marche, "jours_restants": jours_restants}
            _send_alert_email_safe(destinataires_all, subject, context)

        elif jours_restants <= critique_days:
            # ── Critical zone ──
            AlerteDelai.objects.get_or_create(
                niveau_alerte="critique",
                penalite_applicable=False,
                acquitte=False,
                defaults={"date_echeance": marche.date_livraison_prevue, **alerte_kwargs},
                **alerte_kwargs
            )
            _acquit_stale_alertes(marche, keep_niveau="critique", keep_penalite=False)
            for user in gestionnaires:
                create_notification(
                    user,
                    NotificationType.ALERTE_DELAI,
                    f"Le {type_label} {marche.reference} arrive à échéance "
                    f"dans {jours_restants} jour(s) — délai critique.",
                    content_object=marche,
                    lien=f"/gestionnaire/marches/{marche.pk}",
                )
            subject = (
                f"[FMPDF] Alerte délai — {marche.reference} "
                f"({jours_restants}j restants, {type_label})"
            )
            context = {"marche": marche, "jours_restants": jours_restants}
            _send_alert_email_safe(destinataires_all, subject, context)

        elif jours_restants <= warning_days:
            # ── Warning zone ──
            AlerteDelai.objects.get_or_create(
                niveau_alerte="warning",
                penalite_applicable=False,
                acquitte=False,
                defaults={"date_echeance": marche.date_livraison_prevue, **alerte_kwargs},
                **alerte_kwargs
            )
            _acquit_stale_alertes(marche, keep_niveau="warning", keep_penalite=False)
            for user in gestionnaires:
                create_notification(
                    user,
                    NotificationType.ALERTE_DELAI,
                    f"Le {type_label} {marche.reference} arrive à échéance "
                    f"dans {jours_restants} jour(s).",
                    content_object=marche,
                    lien=f"/gestionnaire/marches/{marche.pk}",
                )


@app.task(queue="alerts")
def send_notification_email(notification_id: int):
    try:
        notif = Notification.objects.get(pk=notification_id)
    except Notification.DoesNotExist:
        return
    subject = "Notification FMPDF"
    message = notif.message
    recipient = notif.destinataire.email
    html_message = render_to_string("emails/alerte_delai.html", {"notification": notif})
    send_mail(
        subject,
        message,
        settings.DEFAULT_FROM_EMAIL,
        [recipient],
        html_message=html_message,
    )
    notif.lu = True
    notif.save(update_fields=["lu"])


@app.task(queue="alerts", ignore_result=True)
def write_audit_log_task(
    user_id, action, path, ip_address, user_agent,
    content_type_id, object_id, ancienne_valeur, nouvelle_valeur,
):
    """
    Persist one JournalAudit row asynchronously via Celery so the HTTP
    response is never blocked by the DB write. In development
    (CELERY_TASK_ALWAYS_EAGER=True) this runs synchronously — behaviour
    is identical, only the thread overhead is removed.
    """
    try:
        JournalAudit.objects.create(
            id_utilisateur_id=user_id,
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
