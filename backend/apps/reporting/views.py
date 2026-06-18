from datetime import date, timedelta

from django.contrib.contenttypes.models import ContentType
from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDay, TruncMonth, TruncYear
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.alerts.models import AlerteDelai
from apps.core.permissions import IsGestionnaireOrAdmin
from apps.decharge.models import SignatureDecharge
from apps.procurement.models import LotArticle, MarcheBC
from apps.requests.models import Demande, LigneDemande
from apps.resources.models import InstanceRessource, MouvementStock, Ressource, Stock


class StockInstantaneView(APIView):
    """GET /api/reporting/stock/instantane/"""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        consommables = (
            Ressource.objects.filter(
                id_type__nom_categorie="consommable",
                id_type__actif=True,
            )
            .select_related("id_type", "stock")
            .order_by("designation")
        )
        consommables_data = []
        for r in consommables:
            stock = getattr(r, "stock", None)
            if stock is None:
                continue
            consommables_data.append(
                {
                    "id": r.id_ressource,
                    "designation": r.designation,
                    "categorie": r.id_type.nom_categorie,
                    "quantite_disponible": stock.quantite_disponible,
                    "seuil_alerte": stock.seuil_alerte,
                    "alerte": stock.seuil_alerte is not None and stock.quantite_disponible <= stock.seuil_alerte,
                }
            )

        bien_inventaire = (
            Ressource.objects.filter(
                id_type__nom_categorie="bien_inventaire",
                id_type__actif=True,
            )
            .select_related("id_type")
            .annotate(
                total_instances=Count("instanceressource__id_instance"),
                nb_en_stock=Count(
                    "instanceressource__id_instance",
                    filter=Q(instanceressource__statut="en_stock"),
                ),
                nb_en_service=Count(
                    "instanceressource__id_instance",
                    filter=Q(instanceressource__statut="en_service"),
                ),
                nb_en_maintenance=Count(
                    "instanceressource__id_instance",
                    filter=Q(instanceressource__statut="en_maintenance"),
                ),
                nb_hors_service=Count(
                    "instanceressource__id_instance",
                    filter=Q(instanceressource__statut="hors_service"),
                ),
            )
            .order_by("designation")
        )
        bien_inv_data = [
            {
                "id": r.id_ressource,
                "designation": r.designation,
                "categorie": r.id_type.nom_categorie,
                "total_instances": r.total_instances,
                "en_stock": r.nb_en_stock,
                "en_service": r.nb_en_service,
                "en_maintenance": r.nb_en_maintenance,
                "hors_service": r.nb_hors_service,
            }
            for r in bien_inventaire
        ]

        return Response(
            {"consommables": consommables_data, "bien_inventaire": bien_inv_data}
        )


class StockPeriodiqueView(APIView):
    """GET /api/reporting/stock/periodique/?id_ressource=&date_debut=&date_fin=&unite="""

    permission_classes = [IsGestionnaireOrAdmin]

    _TRUNC = {"jour": TruncDay, "mois": TruncMonth, "annee": TruncYear}
    _FMT = {"jour": "%Y-%m-%d", "mois": "%Y-%m", "annee": "%Y"}

    def get(self, request):
        id_ressource = request.query_params.get("id_ressource")
        date_debut = request.query_params.get("date_debut")
        date_fin = request.query_params.get("date_fin")
        unite = request.query_params.get("unite", "mois")

        if not id_ressource:
            return Response({"error": "id_ressource est requis."}, status=400)

        if unite not in self._TRUNC:
            return Response(
                {"error": "unite doit être 'jour', 'mois' ou 'annee'."}, status=400
            )

        qs = MouvementStock.objects.filter(id_ressource_id=id_ressource)
        if date_debut:
            qs = qs.filter(date_mouvement__date__gte=date_debut)
        if date_fin:
            qs = qs.filter(date_mouvement__date__lte=date_fin)

        trunc_fn = self._TRUNC[unite]
        fmt = self._FMT[unite]

        entrees_dict = {
            row["periode"]: row["total"]
            for row in (
                qs.filter(type_mouvement="entree")
                .annotate(periode=trunc_fn("date_mouvement"))
                .values("periode")
                .annotate(total=Sum("quantite"))
                .order_by("periode")
            )
        }
        sorties_dict = {
            row["periode"]: row["total"]
            for row in (
                qs.filter(type_mouvement__in=["sortie", "retour"])
                .annotate(periode=trunc_fn("date_mouvement"))
                .values("periode")
                .annotate(total=Sum("quantite"))
                .order_by("periode")
            )
        }

        all_periods = sorted(set(entrees_dict) | set(sorties_dict))
        labels, entrees, sorties, solde = [], [], [], []
        running_solde = 0
        for p in all_periods:
            e = entrees_dict.get(p, 0)
            s = sorties_dict.get(p, 0)
            running_solde += e - s
            labels.append(p.strftime(fmt))
            entrees.append(e)
            sorties.append(s)
            solde.append(running_solde)

        return Response(
            {"labels": labels, "entrees": entrees, "sorties": sorties, "solde": solde}
        )


class BilanAnnuelView(APIView):
    """GET /api/reporting/bilan_annuel/?annee="""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        annee = request.query_params.get("annee")
        try:
            annee = int(annee) if annee else timezone.now().year
        except ValueError:
            return Response({"error": "annee doit être un entier."}, status=400)

        mvt_qs = MouvementStock.objects.filter(date_mouvement__year=annee)

        entrees_par_cat = list(
            mvt_qs.filter(type_mouvement="entree")
            .values(categorie=F("id_ressource__id_type__nom_categorie"))
            .annotate(total=Sum("quantite"))
            .order_by("categorie")
        )
        sorties_par_cat = list(
            mvt_qs.filter(type_mouvement="sortie")
            .values(categorie=F("id_ressource__id_type__nom_categorie"))
            .annotate(total=Sum("quantite"))
            .order_by("categorie")
        )

        marches_qs = MarcheBC.objects.filter(date_creation__year=annee)
        marches_stats = {
            "receptionnes": marches_qs.filter(statut="receptionne_et_stocke").count(),
            "en_attente": marches_qs.filter(statut="en_attente_livraison").count(),
        }
        donations = marches_qs.filter(type_acquisition="donation").count()

        consommation_par_entite = list(
            LigneDemande.objects.filter(id_demande__date_demande__year=annee)
            .values(
                type_service=F("id_demande__id_service__id_type_service__nom"),
                nom_service=F("id_demande__id_service__nom_service"),
            )
            .annotate(
                total_demande=Sum("quantite_demandee"),
                total_accorde=Sum("quantite_accordee"),
            )
            .order_by("type_service")
        )

        rebuts = mvt_qs.filter(type_mouvement="rebut").count()
        transferts = mvt_qs.filter(type_mouvement="transfert").count()

        return Response(
            {
                "annee": annee,
                "mouvements": {
                    "entrees_par_categorie": entrees_par_cat,
                    "sorties_par_categorie": sorties_par_cat,
                },
                "marches": marches_stats,
                "donations": donations,
                "consommation_par_entite": consommation_par_entite,
                "rebuts": rebuts,
                "transferts": transferts,
            }
        )


class DashboardView(APIView):
    """GET /api/reporting/dashboard/"""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        today = timezone.localdate()
        current_month = today.replace(day=1)
        start_month = current_month
        for _ in range(11):
            start_month = (start_month.replace(day=1) - timedelta(days=1)).replace(day=1)

        stock_alerts_count = Stock.objects.filter(
            seuil_alerte__isnull=False,
            quantite_disponible__lte=F("seuil_alerte"),
        ).count()

        total_consommables = Stock.objects.filter(
            id_ressource__actif=True,
        ).aggregate(t=Sum("quantite_disponible"))["t"] or 0
        total_biens = InstanceRessource.objects.filter(
            statut="en_stock",
            id_ressource__actif=True,
        ).count()
        total_articles = total_consommables + total_biens

        entrees_ce_mois = MouvementStock.objects.filter(
            date_mouvement__gte=current_month, type_mouvement="entree"
        ).aggregate(t=Sum("quantite"))["t"] or 0
        sorties_ce_mois = MouvementStock.objects.filter(
            date_mouvement__gte=current_month, type_mouvement__in=["sortie", "rebut"]
        ).aggregate(t=Sum("quantite"))["t"] or 0

        total_articles_last_month = total_articles - entrees_ce_mois + sorties_ce_mois

        demandes_en_cours = Demande.objects.filter(statut="en_cours").count()
        demandes_en_cours_last_month = Demande.objects.filter(
            statut="en_cours",
            date_demande__date__lt=current_month,
        ).count()

        consommables = (
            Ressource.objects.filter(
                id_type__nom_categorie="consommable",
                id_type__actif=True,
            )
            .select_related("id_type", "stock")
            .order_by("designation")
        )
        consommables_count = 0
        top_5_consommables = []
        for ressource in consommables:
            stock = getattr(ressource, "stock", None)
            if stock is None:
                continue
            consommables_count += 1
            top_5_consommables.append(
                {
                    "id": ressource.id_ressource,
                    "designation": ressource.designation,
                    "quantite_disponible": stock.quantite_disponible,
                    "seuil_alerte": stock.seuil_alerte,
                    "alerte": stock.seuil_alerte is not None and stock.quantite_disponible <= stock.seuil_alerte,
                }
            )

        top_5_consommables.sort(key=lambda x: (not x["alerte"], x["quantite_disponible"]))

        bien_inventaire_count = Ressource.objects.filter(
            id_type__nom_categorie="bien_inventaire",
            id_type__actif=True,
        ).count()


        marches_deadline_proche = (
            AlerteDelai.objects.filter(
                id_marche__type_acquisition="marche",
                date_echeance__lte=today + timedelta(days=7),
                acquitte=False,
            )
            .values("id_marche")
            .distinct()
            .count()
        )

        decharges_en_attente_signature = SignatureDecharge.objects.filter(
            statut="non_signe"
        ).count()

        monthly_entrees = list(
            MouvementStock.objects.filter(
                type_mouvement="entree",
                date_mouvement__date__gte=start_month,
            )
            .annotate(mois=TruncMonth("date_mouvement"))
            .values("mois")
            .annotate(total=Sum("quantite"))
            .order_by("mois")
        )
        monthly_sorties = list(
            MouvementStock.objects.filter(
                type_mouvement="sortie",
                date_mouvement__date__gte=start_month,
            )
            .annotate(mois=TruncMonth("date_mouvement"))
            .values("mois")
            .annotate(total=Sum("quantite"))
            .order_by("mois")
        )

        monthly_map = {}
        for row in monthly_entrees:
            key = row["mois"].strftime("%Y-%m") if row["mois"] else None
            if not key:
                continue
            monthly_map[key] = {
                "mois": key,
                "entrees": int(row["total"] or 0),
                "sorties": 0,
            }
        for row in monthly_sorties:
            key = row["mois"].strftime("%Y-%m") if row["mois"] else None
            if not key:
                continue
            monthly_map.setdefault(key, {"mois": key, "entrees": 0, "sorties": 0})
            monthly_map[key]["sorties"] = int(row["total"] or 0)

        monthly_acquisitions = []
        cursor = start_month
        while cursor <= current_month:
            key = cursor.strftime("%Y-%m")
            monthly_acquisitions.append(
                monthly_map.get(key, {"mois": key, "entrees": 0, "sorties": 0})
            )
            cursor = (cursor.replace(day=28) + timedelta(days=4)).replace(day=1)

        recent_demandes = [
            {
                "id": demande.id_demande,
                "reference": f"DEM-{demande.date_demande.year}-{demande.id_demande:04d}",
                "service": {
                    "nom_service": demande.id_service.nom_service if demande.id_service else "—",
                    "type_service": demande.id_service.id_type_service.nom if demande.id_service and demande.id_service.id_type_service else None,
                },
                "urgence": demande.urgence,
                "statut": demande.statut,
                "date_demande": demande.date_demande.isoformat(),
            }
            for demande in Demande.objects.select_related("id_service")
            .order_by("-date_demande")[:5]
        ]

        active_alerts = [
            {
                "id": alerte.id_alerte,
                "reference": alerte.id_marche.reference,
                "id_marche": {"reference": alerte.id_marche.reference},
                "jours": alerte.jours_restants,
                "progress": _deadline_progress(alerte.jours_restants),
                "niveau": alerte.niveau_alerte,
                "date_echeance": alerte.date_echeance.isoformat(),
                "timestamp": alerte.date_alerte.isoformat() if alerte.date_alerte else None,
            }
            for alerte in AlerteDelai.objects.select_related("id_marche")
            .filter(acquitte=False, date_echeance__lte=today + timedelta(days=7))
            .order_by("date_echeance")[:5]
        ]

        recent_activity = _build_dashboard_activity()

        visible_attente_q = Q(statut="en_attente_livraison") & (
            Q(source="manuel") | Q(source="import", import_excel__statut_import="en_revision")
        )

        marches_en_attente = MarcheBC.objects.filter(
            visible_attente_q, type_acquisition="marche"
        ).count()

        bc_en_attente = MarcheBC.objects.filter(
            visible_attente_q, type_acquisition="bon_commande"
        ).count()

        dons_en_attente = MarcheBC.objects.filter(
            visible_attente_q, type_acquisition="donation"
        ).count()

        total_resources = Ressource.objects.filter(actif=True).count()
        total_demandes = Demande.objects.count()
        total_decharges = SignatureDecharge.objects.count()
        total_marches_all = MarcheBC.objects.filter(type_acquisition="marche").count()
        total_bc_all = MarcheBC.objects.filter(type_acquisition="bon_commande").count()
        total_dons_all = MarcheBC.objects.filter(type_acquisition="donation").count()

        return Response(
            {
                "kpis": {
                    "total_articles": total_articles,
                    "delta_articles": _percentage_delta(total_articles, total_articles_last_month),
                    "demandes_en_cours": demandes_en_cours,
                    "delta_demandes": _percentage_delta(demandes_en_cours, demandes_en_cours_last_month),
                    "decharges_en_attente": decharges_en_attente_signature,
                    "stock_alerts": stock_alerts_count,
                    "marches_en_attente": marches_en_attente,
                    "bc_en_attente": bc_en_attente,
                    "dons_en_attente": dons_en_attente,
                    "marches_delai_proche": marches_deadline_proche,
                    "total_resources": total_resources,
                    "total_demandes": total_demandes,
                    "total_decharges": total_decharges,
                    "total_marches": total_marches_all,
                    "total_bc": total_bc_all,
                    "total_dons": total_dons_all,
                },
                "stock_alerts": stock_alerts_count,
                "stock_alerts_count": stock_alerts_count,
                "marches_en_attente": marches_en_attente,
                "bc_en_attente": bc_en_attente,
                "dons_en_attente": dons_en_attente,
                "marches_delai_proche": marches_deadline_proche,
                "marches_deadline_proche": marches_deadline_proche,
                "demandes_en_cours": demandes_en_cours,
                "decharges_en_attente": decharges_en_attente_signature,
                "decharges_en_attente_signature": decharges_en_attente_signature,
                "monthly_acquisitions": monthly_acquisitions,
                "category_distribution": [
                    {"name": "Consommables", "value": consommables_count},
                    {"name": "Biens inventaire", "value": bien_inventaire_count},
                ],
                "recent_demandes": recent_demandes,
                "active_alerts": active_alerts,
                "recent_activity": recent_activity,
                "top_5_consommables": top_5_consommables[:5],
            }
        )


def _percentage_delta(current_value, previous_value):
    if previous_value in (None, 0):
        return 100 if current_value else 0
    return round(((current_value - previous_value) / previous_value) * 100)


def _deadline_progress(days_remaining):
    if days_remaining is None:
        return None
    if days_remaining <= 0:
        return 100
    return max(0, min(100, round(((7 - min(days_remaining, 7)) / 7) * 100)))


def _format_time_ago(moment):
    if not moment:
        return ""
    localized = timezone.localtime(moment) if timezone.is_aware(moment) else timezone.make_aware(moment)
    delta = timezone.now() - localized
    if delta.days > 0:
        return f"il y a {delta.days}j"
    hours = delta.seconds // 3600
    if hours > 0:
        return f"il y a {hours}h"
    minutes = max(1, delta.seconds // 60)
    return f"il y a {minutes}min"


def _build_dashboard_activity():
    events = []

    for demande in Demande.objects.select_related("id_service").order_by("-date_demande")[:3]:
        service_name = demande.id_service.nom_service if demande.id_service else "—"
        events.append(
            {
                "id": f"demande-{demande.id_demande}",
                "type": "demande_recue",
                "title": f"Nouvelle demande #{demande.id_demande:04d}",
                "description": service_name,
                "timestamp": demande.date_demande,
                "time_ago": _format_time_ago(demande.date_demande),
            }
        )

    for signature in SignatureDecharge.objects.select_related("id_decharge").filter(
        date_signature__isnull=False,
    ).order_by("-date_signature")[:3]:
        events.append(
            {
                "id": f"decharge-{signature.id_signature}",
                "type": "decharge_signee",
                "title": f"Décharge {signature.id_decharge.numero_decharge} signée",
                "description": signature.statut,
                "timestamp": signature.date_signature,
                "time_ago": _format_time_ago(signature.date_signature),
            }
        )

    for alerte in AlerteDelai.objects.select_related("id_marche").filter(acquitte=False).order_by("-date_alerte")[:3]:
        days_remaining = alerte.jours_restants
        events.append(
            {
                "id": f"alerte-{alerte.id_alerte}",
                "type": "stock_alerte",
                "title": f"Alerte délai {alerte.id_marche.reference}",
                "description": (
                    f"Échéance dépassée de {abs(days_remaining)}j"
                    if days_remaining <= 0
                    else f"{days_remaining}j restants"
                ),
                "timestamp": alerte.date_alerte,
                "time_ago": _format_time_ago(alerte.date_alerte),
            }
        )

    for mouvement in MouvementStock.objects.select_related("id_ressource").filter(
        type_mouvement="entree",
    ).order_by("-date_mouvement")[:3]:
        events.append(
            {
                "id": f"mouvement-{mouvement.id_mouvement}",
                "type": "import_valide",
                "title": f"Entrée validée : {mouvement.id_ressource.designation}",
                "description": f"+{mouvement.quantite} unité(s)",
                "timestamp": mouvement.date_mouvement,
                "time_ago": _format_time_ago(mouvement.date_mouvement),
            }
        )

    events.sort(key=lambda item: item["timestamp"], reverse=True)
    return [
        {
            **event,
            "timestamp": event["timestamp"].isoformat() if event.get("timestamp") else None,
        }
        for event in events[:6]
    ]


class StatistiquesAchatsView(APIView):
    """GET /api/reporting/statistiques_achats/?date_debut=&date_fin=&type_acquisition=&entite="""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        date_debut = request.query_params.get("date_debut")
        date_fin = request.query_params.get("date_fin")
        type_acquisition = request.query_params.get("type_acquisition")
        entite = request.query_params.get("entite")

        qs = MouvementStock.objects.filter(type_mouvement="entree")

        if date_debut:
            qs = qs.filter(date_mouvement__date__gte=date_debut)
        if date_fin:
            qs = qs.filter(date_mouvement__date__lte=date_fin)

        if type_acquisition:
            lot_ct = ContentType.objects.get_for_model(LotArticle)
            lot_ids = LotArticle.objects.filter(
                id_marche__type_acquisition=type_acquisition
            ).values_list("id_lot", flat=True)
            qs = qs.filter(content_type=lot_ct, object_id__in=lot_ids)

        if entite:
            qs = qs.filter(
                id_utilisateur__id_service__id_type_service__nom=entite
            )

        monthly = (
            qs.annotate(mois=TruncMonth("date_mouvement"))
            .values("mois")
            .annotate(total=Sum("quantite"), nombre_mouvements=Count("id_mouvement"))
            .order_by("mois")
        )

        return Response(
            {
                "data": [
                    {
                        "mois": row["mois"].strftime("%Y-%m") if row["mois"] else None,
                        "total": row["total"],
                        "nombre_mouvements": row["nombre_mouvements"],
                    }
                    for row in monthly
                ]
            }
        )


class DashboardSummaryView(APIView):
    """GET /api/reporting/dashboard-summary/ — lightweight KPI snapshot."""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        from apps.procurement.models import ImportExcelBC  # noqa: PLC0415
        from apps.returns.models import RetourMateriel    # noqa: PLC0415

        consommables_count = Ressource.objects.filter(
            id_type__nom_categorie="consommable",
            id_type__actif=True,
        ).count()
        biens_count = Ressource.objects.filter(
            id_type__nom_categorie="bien_inventaire",
            id_type__actif=True,
        ).count()
        alertes_actives_count = AlerteDelai.objects.filter(acquitte=False).count()
        demandes_en_attente_count = Demande.objects.filter(statut="en_cours").count()
        retours_en_attente_count = RetourMateriel.objects.filter(statut="en_attente").count()
        imports_en_revision_count = ImportExcelBC.objects.filter(
            statut_import="en_revision"
        ).count()

        return Response(
            {
                "consommables_count": consommables_count,
                "biens_count": biens_count,
                "alertes_actives_count": alertes_actives_count,
                "demandes_en_attente_count": demandes_en_attente_count,
                "retours_en_attente_count": retours_en_attente_count,
                "imports_en_revision_count": imports_en_revision_count,
            }
        )


class StatistiquesDemandesView(APIView):
    """GET /api/reporting/statistiques_demandes/?annee=&service=&urgence="""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        from apps.users.models import Service  # noqa: PLC0415

        annee = request.query_params.get("annee")
        service_id = request.query_params.get("service")
        urgence = request.query_params.get("urgence")

        try:
            annee = int(annee) if annee else timezone.now().year
        except ValueError:
            return Response({"error": "annee doit être un entier."}, status=400)

        qs = Demande.objects.filter(date_demande__year=annee)
        if service_id:
            qs = qs.filter(id_service_id=service_id)
        if urgence:
            qs = qs.filter(urgence=urgence)

        # ── KPIs ────────────────────────────────────────────────────────────
        total = qs.count()
        en_cours = qs.filter(statut="en_cours").count()
        traite = qs.filter(statut="traite").count()
        refuse = qs.filter(statut="refuse").count()
        en_instance = qs.filter(statut="en_instance").count()

        taux_traitement = round((traite / total) * 100) if total > 0 else 0
        taux_refus = round((refuse / total) * 100) if total > 0 else 0

        # ── Lignes agrégées ─────────────────────────────────────────────────
        lignes_qs = LigneDemande.objects.filter(id_demande__in=qs)
        total_demandee = lignes_qs.aggregate(t=Sum("quantite_demandee"))["t"] or 0
        total_accordee = lignes_qs.aggregate(t=Sum("quantite_accordee"))["t"] or 0
        total_livree = lignes_qs.aggregate(t=Sum("quantite_livree"))["t"] or 0
        taux_satisfaction = (
            round((total_accordee / total_demandee) * 100)
            if total_demandee > 0
            else 0
        )

        # ── Evolution mensuelle ─────────────────────────────────────────────
        monthly_all = list(
            qs.annotate(mois=TruncMonth("date_demande"))
            .values("mois")
            .annotate(total=Count("id_demande"))
            .order_by("mois")
        )
        monthly_traite = dict(
            qs.filter(statut="traite")
            .annotate(mois=TruncMonth("date_demande"))
            .values("mois")
            .annotate(total=Count("id_demande"))
            .order_by("mois")
            .values_list("mois", "total")
        )
        monthly_refuse = dict(
            qs.filter(statut="refuse")
            .annotate(mois=TruncMonth("date_demande"))
            .values("mois")
            .annotate(total=Count("id_demande"))
            .order_by("mois")
            .values_list("mois", "total")
        )

        evolution_mensuelle = [
            {
                "mois": row["mois"].strftime("%Y-%m") if row["mois"] else None,
                "total": row["total"],
                "traite": monthly_traite.get(row["mois"], 0),
                "refuse": monthly_refuse.get(row["mois"], 0),
            }
            for row in monthly_all
        ]

        # ── Répartition par statut ──────────────────────────────────────────
        repartition_statut = [
            {"statut": "en_cours", "label": "En cours", "count": en_cours},
            {"statut": "traite", "label": "Traitées", "count": traite},
            {"statut": "refuse", "label": "Refusées", "count": refuse},
            {"statut": "en_instance", "label": "En instance", "count": en_instance},
        ]

        # ── Répartition par urgence ─────────────────────────────────────────
        repartition_urgence = list(
            qs.values("urgence")
            .annotate(count=Count("id_demande"))
            .order_by("urgence")
        )

        # ── Par service ─────────────────────────────────────────────────────
        par_service = list(
            qs.values(
                nom_service=F("id_service__nom_service"),
            )
            .annotate(
                total=Count("id_demande"),
                nb_traite=Count(
                    "id_demande", filter=Q(statut="traite")
                ),
                nb_refuse=Count(
                    "id_demande", filter=Q(statut="refuse")
                ),
            )
            .order_by("-total")[:10]
        )

        # ── Top ressources demandées ────────────────────────────────────────
        top_ressources = list(
            lignes_qs.values(
                designation=F("id_ressource__designation"),
            )
            .annotate(
                total_demandee_res=Sum("quantite_demandee"),
                total_accordee_res=Sum("quantite_accordee"),
            )
            .order_by("-total_demandee_res")[:10]
        )

        # ── Délai moyen de traitement (jours) ──────────────────────────────
        demandes_traitees = qs.filter(
            statut__in=["traite", "refuse"],
            date_validation__isnull=False,
        )
        delai_moyen = None
        if demandes_traitees.exists():
            from django.db.models import Avg, ExpressionWrapper, DurationField  # noqa: PLC0415

            avg_delta = demandes_traitees.annotate(
                delai=ExpressionWrapper(
                    F("date_validation") - F("date_demande"),
                    output_field=DurationField(),
                )
            ).aggregate(avg_delai=Avg("delai"))["avg_delai"]
            if avg_delta:
                delai_moyen = round(avg_delta.total_seconds() / 86400, 1)

        # ── Services list for filter ────────────────────────────────────────
        services = list(
            Service.objects.filter(actif=True)
            .values("id_service", "nom_service")
            .order_by("nom_service")
        )

        return Response(
            {
                "annee": annee,
                "kpis": {
                    "total": total,
                    "en_cours": en_cours,
                    "traite": traite,
                    "refuse": refuse,
                    "en_instance": en_instance,
                    "taux_traitement": taux_traitement,
                    "taux_refus": taux_refus,
                    "taux_satisfaction": taux_satisfaction,
                    "total_demandee": total_demandee,
                    "total_accordee": total_accordee,
                    "total_livree": total_livree,
                    "delai_moyen": delai_moyen,
                },
                "evolution_mensuelle": evolution_mensuelle,
                "repartition_statut": repartition_statut,
                "repartition_urgence": repartition_urgence,
                "par_service": par_service,
                "top_ressources": top_ressources,
                "services": services,
            }
        )


class StatistiquesDechargesView(APIView):
    """GET /api/reporting/statistiques_decharges/?annee=&service="""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        from apps.decharge.models import Decharge, LigneDecharge, SignatureDecharge  # noqa: PLC0415
        from apps.users.models import Service  # noqa: PLC0415

        annee = request.query_params.get("annee")
        service_id = request.query_params.get("service")

        try:
            annee = int(annee) if annee else timezone.now().year
        except ValueError:
            return Response({"error": "annee doit être un entier."}, status=400)

        qs = Decharge.objects.filter(date_generation__year=annee)
        if service_id:
            qs = qs.filter(id_demande__id_service_id=service_id)

        # ── KPIs ────────────────────────────────────────────────────────────
        total = qs.count()
        # Decharge.statut never reaches "en_attente_signature" in practice;
        # the pending-signature state lives on SignatureDecharge.statut="non_signe".
        en_attente_signature = SignatureDecharge.objects.filter(
            id_decharge__in=qs,
            statut="non_signe",
        ).count()

        # "Livrées ce mois" = discharges whose signature was confirmed this month.
        today = timezone.localdate()
        livrees_ce_mois = SignatureDecharge.objects.filter(
            id_decharge__in=qs,
            statut="signe",
            date_signature__year=today.year,
            date_signature__month=today.month,
        ).count()

        # Délai moyen de signature (jours)
        signed_decharges = qs.filter(
            signature__statut="signe",
            signature__date_signature__isnull=False,
        )
        delai_moyen = None
        if signed_decharges.exists():
            from django.db.models import Avg, ExpressionWrapper, DurationField  # noqa: PLC0415

            avg_delta = signed_decharges.annotate(
                delai=ExpressionWrapper(
                    F("signature__date_signature") - F("date_generation"),
                    output_field=DurationField(),
                )
            ).aggregate(avg_delai=Avg("delai"))["avg_delai"]
            if avg_delta:
                try:
                    delai_moyen = round(avg_delta.total_seconds() / 86400, 1)
                except AttributeError:
                    try:
                        delai_moyen = round(float(avg_delta) / 86400, 1)
                    except (ValueError, TypeError):
                        delai_moyen = None

        # ── Evolution mensuelle (Stacked BarChart structure) ────────────────
        monthly_groups = (
            qs.annotate(mois=TruncMonth("date_generation"))
            .values("mois", "statut")
            .annotate(total=Count("id_decharge"))
            .order_by("mois")
        )

        evolution_map = {}
        for row in monthly_groups:
            m = row["mois"]
            if not m:
                continue
            m_str = m.strftime("%Y-%m") if hasattr(m, "strftime") else str(m)[:7]

            evolution_map.setdefault(
                m_str,
                {
                    "mois": m_str,
                    "generee": 0,
                    "signee": 0,
                },
            )
            statut = row["statut"]
            if statut in evolution_map[m_str]:
                evolution_map[m_str][statut] = row["total"]

        evolution_mensuelle = sorted(evolution_map.values(), key=lambda x: x["mois"])

        # ── Délai moyen par mois (LineChart) ───────────────────────────────
        monthly_delays = (
            signed_decharges.annotate(mois=TruncMonth("date_generation"))
            .values("mois")
            .annotate(
                avg_delai=Avg(
                    ExpressionWrapper(
                        F("signature__date_signature") - F("date_generation"),
                        output_field=DurationField(),
                    )
                )
            )
            .order_by("mois")
        )
        delai_evolution = []
        for row in monthly_delays:
            m = row["mois"]
            if not m:
                continue
            m_str = m.strftime("%Y-%m") if hasattr(m, "strftime") else str(m)[:7]
            avg_d = row["avg_delai"]
            delai_jours = 0
            if avg_d:
                try:
                    delai_jours = round(avg_d.total_seconds() / 86400, 1)
                except AttributeError:
                    try:
                        delai_jours = round(float(avg_d) / 86400, 1)
                    except (ValueError, TypeError):
                        delai_jours = 0
            delai_evolution.append({"mois": m_str, "delai": delai_jours})

        # ── Par service destinataire (BarChart horizontal) ──────────────────
        par_service = list(
            qs.values(nom_service=F("id_demande__id_service__nom_service"))
            .annotate(total=Count("id_decharge"))
            .order_by("-total")[:10]
        )

        # ── Répartition consommable vs bien inventaire (PieChart) ──────────
        lignes_qs = LigneDecharge.objects.filter(id_decharge__in=qs)
        repartition_lignes = list(
            lignes_qs.values("type_ligne")
            .annotate(total=Count("id_ligne_decharge"), quantite_totale=Sum("quantite"))
            .order_by("type_ligne")
        )

        # ── Pipeline Decharges ──────────────────────────────────────────────
        pipeline_generee = total
        pipeline_non_signee = SignatureDecharge.objects.filter(
            id_decharge__in=qs,
            statut="non_signe",
        ).count()
        pipeline_signee = qs.filter(statut="signee").count()

        pipeline = [
            {"stage": "Générées", "count": pipeline_generee},
            {"stage": "Non signées", "count": pipeline_non_signee},
            {"stage": "Signées", "count": pipeline_signee},
        ]

        # Services list for filter
        services = list(
            Service.objects.filter(actif=True)
            .values("id_service", "nom_service")
            .order_by("nom_service")
        )

        return Response(
            {
                "annee": annee,
                "kpis": {
                    "total": total,
                    "en_attente_signature": en_attente_signature,
                    "livrees_ce_mois": livrees_ce_mois,
                    "delai_moyen": delai_moyen,
                },
                "evolution_mensuelle": evolution_mensuelle,
                "delai_evolution": delai_evolution,
                "par_service": par_service,
                "repartition_lignes": repartition_lignes,
                "pipeline": pipeline,
                "services": services,
            }
        )


class StatistiquesRetoursView(APIView):
    """GET /api/reporting/statistiques_retours/?annee=&service="""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        from apps.returns.models import RetourMateriel  # noqa: PLC0415
        from apps.users.models import Service  # noqa: PLC0415

        annee = request.query_params.get("annee")
        service_id = request.query_params.get("service")

        try:
            annee = int(annee) if annee else timezone.now().year
        except ValueError:
            return Response({"error": "annee doit être un entier."}, status=400)

        qs = RetourMateriel.objects.filter(date_retour__year=annee)
        if service_id:
            qs = qs.filter(id_retourne_par__id_service_id=service_id)

        # ── KPIs ────────────────────────────────────────────────────────────
        today = timezone.localdate()
        total_ce_mois = qs.filter(
            date_retour__year=today.year,
            date_retour__month=today.month,
        ).count()

        en_attente = qs.filter(statut="en_attente").count()

        treated = qs.filter(statut="traite")
        total_treated = treated.count()

        repares = treated.filter(decision="repare").count()
        taux_reparation = round((repares / total_treated) * 100) if total_treated > 0 else 0

        reutilises = treated.filter(decision__in=["en_stock", "reaffecte"]).count()
        taux_reutilisation = round((reutilises / total_treated) * 100) if total_treated > 0 else 0

        # ── Evolution mensuelle (BarChart) ──────────────────────────────────
        monthly_groups = (
            qs.annotate(mois=TruncMonth("date_retour"))
            .values("mois")
            .annotate(total=Count("id_retour"))
            .order_by("mois")
        )

        evolution_mensuelle = []
        for row in monthly_groups:
            m = row["mois"]
            if not m:
                continue
            m_str = m.strftime("%Y-%m") if hasattr(m, "strftime") else str(m)[:7]
            evolution_mensuelle.append({"mois": m_str, "total": row["total"]})

        # ── Répartition par motif (PieChart) ────────────────────────────────
        repartition_motif = list(
            qs.values("motif_retour")
            .annotate(count=Count("id_retour"))
            .order_by("motif_retour")
        )

        # ── Répartition par décision (PieChart) ─────────────────────────────
        repartition_decision = list(
            treated.exclude(decision="")
            .values("decision")
            .annotate(count=Count("id_retour"))
            .order_by("decision")
        )

        # ── Top ressources retournées (BarChart horizontal) ────────────────
        top_ressources = list(
            qs.values(designation=F("id_ressource__designation"))
            .annotate(total=Count("id_retour"))
            .order_by("-total")[:10]
        )

        # Services list for filter
        services = list(
            Service.objects.filter(actif=True)
            .values("id_service", "nom_service")
            .order_by("nom_service")
        )

        return Response(
            {
                "annee": annee,
                "kpis": {
                    "total_ce_mois": total_ce_mois,
                    "en_attente": en_attente,
                    "taux_reparation": taux_reparation,
                    "taux_reutilisation": taux_reutilisation,
                },
                "evolution_mensuelle": evolution_mensuelle,
                "repartition_motif": repartition_motif,
                "repartition_decision": repartition_decision,
                "top_ressources": top_ressources,
                "services": services,
            }
        )


class StatistiquesInventaireView(APIView):
    """GET /api/reporting/statistiques_inventaire/"""

    permission_classes = [IsGestionnaireOrAdmin]

    def get(self, request):
        queryset = InstanceRessource.objects.filter(id_ressource__actif=True)

        # ── KPIs ────────────────────────────────────────────────────────────
        total_instances = queryset.count()

        valeur_totale_parc_val = queryset.aggregate(valeur=Sum("valeur_acquisition"))["valeur"] or 0
        valeur_totale_parc = round(float(valeur_totale_parc_val), 2)

        nb_en_service = queryset.filter(statut="en_service").count()
        taux_utilisation_global = round((nb_en_service / total_instances) * 100) if total_instances > 0 else 0

        en_maintenance = queryset.filter(statut="en_maintenance").count()
        au_debarras = queryset.filter(statut="debarras").count()

        # ── 1. Distribution par statut (PieChart) ───────────────────────────
        statut_map = {
            "en_stock": "En stock",
            "en_service": "En service",
            "en_maintenance": "En maintenance",
            "debarras": "Au débarras",
        }
        distribution_statut = {s: {"statut": s, "label": label, "count": 0} for s, label in statut_map.items()}
        for item in queryset.values("statut").annotate(count=Count("id_instance")):
            s = item["statut"]
            if s in distribution_statut:
                distribution_statut[s]["count"] = item["count"]
        distribution_statut_list = list(distribution_statut.values())

        # ── 2. Distribution par état (PieChart) ─────────────────────────────
        etat_map = {
            "neuf": "Neuf",
            "bon_etat": "Bon état",
            "endommage": "Endommagé",
            "hors_service": "Hors service",
            "retourne": "Retourné",
        }
        distribution_etat = {e: {"etat": e, "label": label, "count": 0} for e, label in etat_map.items()}
        for item in queryset.values("etat").annotate(count=Count("id_instance")):
            e = item["etat"]
            if e in distribution_etat:
                distribution_etat[e]["count"] = item["count"]
            else:
                distribution_etat[e] = {"etat": e, "label": e, "count": item["count"]}
        distribution_etat_list = list(distribution_etat.values())

        # ── 3. Valeur du parc par catégorie (Treemap) ────────────────────────
        valeur_par_categorie_qs = (
            queryset.values(cat_name=F("id_ressource__id_categorie__nom_categorie"))
            .annotate(
                count=Count("id_instance"),
                valeur_totale=Sum("valeur_acquisition")
            )
            .order_by("-count")
        )
        valeur_par_categorie = []
        for item in valeur_par_categorie_qs:
            name = item["cat_name"] or "Non classé"
            v_tot = item["valeur_totale"] or 0
            valeur_par_categorie.append({
                "name": name,
                "value": item["count"],
                "valeur": round(float(v_tot), 2),
            })

        # ── 4. Âge du parc (BarChart) ───────────────────────────────────────
        dates = queryset.filter(date_acquisition__isnull=False).values_list("date_acquisition", flat=True)
        age_under_1 = 0
        age_1_3 = 0
        age_3_5 = 0
        age_over_5 = 0
        today = date.today()
        for d in dates:
            delta_days = (today - d).days
            years = delta_days / 365.25
            if years < 1:
                age_under_1 += 1
            elif years < 3:
                age_1_3 += 1
            elif years < 5:
                age_3_5 += 1
            else:
                age_over_5 += 1
        age_parc = [
            {"range": "< 1 an", "label": "Moins d'un an", "count": age_under_1},
            {"range": "1-3 ans", "label": "1 à 3 ans", "count": age_1_3},
            {"range": "3-5 ans", "label": "3 à 5 ans", "count": age_3_5},
            {"range": "> 5 ans", "label": "Plus de 5 ans", "count": age_over_5},
        ]

        # ── 5. Taux d'utilisation (BarChart horizontal) ─────────────────────
        taux_ressource_qs = (
            queryset.values(designation=F("id_ressource__designation"))
            .annotate(
                total=Count("id_instance"),
                en_service=Count("id_instance", filter=Q(statut="en_service")),
            )
            .order_by("-total")
        )
        taux_utilisation_ressource = []
        for item in taux_ressource_qs:
            total = item["total"]
            en_serv = item["en_service"]
            pct = round((en_serv / total) * 100) if total > 0 else 0
            taux_utilisation_ressource.append({
                "designation": item["designation"],
                "total": total,
                "en_service": en_serv,
                "percentage": pct
            })
        taux_utilisation_ressource = taux_utilisation_ressource[:15]

        # ── 6. Affectation par service (BarChart empilé) ────────────────────
        affectation_service_qs = (
            queryset.values(nom_service=F("id_service_actuel__nom_service"))
            .annotate(
                en_stock=Count("id_instance", filter=Q(statut="en_stock")),
                en_service=Count("id_instance", filter=Q(statut="en_service")),
                en_maintenance=Count("id_instance", filter=Q(statut="en_maintenance")),
                debarras=Count("id_instance", filter=Q(statut="debarras")),
                total=Count("id_instance"),
            )
            .order_by("-total")
        )
        affectation_par_service = []
        for item in affectation_service_qs:
            service_name = item["nom_service"] or "Non affecté"
            affectation_par_service.append({
                "service": service_name,
                "en_stock": item["en_stock"],
                "en_service": item["en_service"],
                "en_maintenance": item["en_maintenance"],
                "debarras": item["debarras"],
                "total": item["total"],
            })
        affectation_par_service = affectation_par_service[:15]

        return Response({
            "kpis": {
                "total_instances": total_instances,
                "valeur_totale_parc": valeur_totale_parc,
                "taux_utilisation_global": taux_utilisation_global,
                "en_maintenance": en_maintenance,
                "au_debarras": au_debarras,
            },
            "distribution_statut": distribution_statut_list,
            "distribution_etat": distribution_etat_list,
            "valeur_par_categorie": valeur_par_categorie,
            "age_parc": age_parc,
            "taux_utilisation_ressource": taux_utilisation_ressource,
            "affectation_par_service": affectation_par_service,
        })