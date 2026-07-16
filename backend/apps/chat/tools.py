from django.db.models import F

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_stock",
            "description": (
                "Get the current stock quantity for a "
                "consumable resource by its exact or "
                "partial designation (name). Use this "
                "when the user asks about quantities of "
                "consumable items (paper, pens, gloves, "
                "etc.)."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "designation": {
                        "type": "string",
                        "description": "Resource name or partial name, in French",
                    }
                },
                "required": ["designation"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_resources",
            "description": (
                "Search for any resource (consumable or "
                "inventory asset) by name when you're not "
                "sure of the exact designation, or when "
                "get_stock found nothing. Returns matching "
                "resource names and their type. Try "
                "different forms (singular/plural, partial "
                "words) if the first search returns nothing."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search term, in French",
                    }
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_dashboard_summary",
            "description": (
                "Get an overview of current warehouse "
                "activity: stock alert count, pending "
                "demands, discharges awaiting signature, "
                "pending returns, and active deadline "
                "alerts."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_inventory_assets",
            "description": (
                "Get a count summary of inventory "
                "assets (individually-tracked equipment "
                "like computers, projectors, furniture) "
                "by designation, broken down by status "
                "(en_stock=available, en_service=in use, "
                "en_maintenance=under maintenance, "
                "debarras=decommissioned). Use this after "
                "search_resources identifies something as "
                "'bien_inventaire', or directly when the "
                "user asks how many of an equipment type "
                "exist."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "designation": {
                        "type": "string",
                        "description": "Equipment name or partial name, in French",
                    }
                },
                "required": ["designation"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_instance_by_serial",
            "description": (
                "Look up a specific inventory asset by "
                "its serial/inventory number (format "
                "INV-YYYY-NNNN) to find its status, "
                "condition, and current department."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "numero_inventaire": {
                        "type": "string",
                        "description": "Inventory number, e.g. INV-2026-0106",
                    }
                },
                "required": ["numero_inventaire"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_movement_history",
            "description": (
                "Get the recent stock movement history "
                "(entries, exits, returns) for a resource "
                "by designation."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "designation": {
                        "type": "string",
                        "description": "Resource name, in French",
                    }
                },
                "required": ["designation"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_pending_decharges",
            "description": (
                "Get the list of discharge receipts "
                "(decharges) currently awaiting a "
                "signature."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_pending_demands",
            "description": (
                "Get the list of resource demand requests "
                "currently open or pending."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_pending_returns",
            "description": (
                "Get the list of material returns awaiting "
                "processing by the warehouse manager."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_deadline_alerts",
            "description": (
                "Get the list of active procurement "
                "deadline alerts (contracts or purchase "
                "orders approaching or past their "
                "deadline)."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_stock_alerts_list",
            "description": (
                "Get the list of consumable resources "
                "currently at or below their stock alert "
                "threshold (low stock)."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
]


def tool_get_stock(designation: str) -> dict:
    from apps.resources.models import Stock
    stocks = Stock.objects.filter(
        id_ressource__designation__icontains=designation,
        id_ressource__actif=True,
    ).select_related('id_ressource')
    data = [
        {
            'designation': s.id_ressource.designation,
            'unite': s.id_ressource.unite_mesure,
            'disponible': s.quantite_disponible,
            'reservee': s.quantite_reservee,
            'alerte': s.est_en_alerte,
        }
        for s in stocks
    ]
    if not data:
        return {
            "found": False,
            "message": (
                f"Aucun stock trouve pour '{designation}'. "
                "Essayez search_resources pour trouver le "
                "nom exact, ou il s'agit peut-etre d'un "
                "bien d'inventaire (non suivi par quantite)."
            ),
        }
    return {"found": True, "data": data}


def tool_search_resources(query: str) -> dict:
    from apps.resources.models import Ressource
    resources = list(Ressource.objects.filter(
        designation__icontains=query
    )[:10])
    if not resources:
        alt = query[:-1] if query.endswith('s') else query + 's'
        resources = list(Ressource.objects.filter(
            designation__icontains=alt
        )[:10])
    return {
        "results": [
            {
                "designation": r.designation,
                "type": "consommable" if r.is_consommable else "bien_inventaire",
            }
            for r in resources
        ]
    }


def tool_get_dashboard_summary() -> dict:
    from apps.resources.models import Stock
    from apps.requests.models import Demande
    from apps.decharge.models import SignatureDecharge
    from apps.returns.models import RetourMateriel
    from apps.alerts.models import AlerteDelai

    return {
        "alertes_stock": Stock.objects.filter(
            quantite_disponible__lte=F('seuil_alerte')
        ).count(),
        "demandes_en_attente": Demande.objects.filter(
            statut__in=['en_cours', 'en_instance']
        ).count(),
        "decharges_en_attente_signature": SignatureDecharge.objects.filter(
            statut='non_signe'
        ).count(),
        "retours_en_attente": RetourMateriel.objects.filter(
            statut='en_attente'
        ).count(),
        "alertes_delai_actives": AlerteDelai.objects.filter(
            acquitte=False
        ).count(),
    }


def tool_search_inventory_assets(designation: str) -> dict:
    from apps.resources.models import InstanceRessource
    from django.db.models import Count

    instances = InstanceRessource.objects.filter(
        id_ressource__designation__icontains=designation
    )
    if not instances.exists():
        alt = designation[:-1] if designation.endswith('s') else designation + 's'
        instances = InstanceRessource.objects.filter(
            id_ressource__designation__icontains=alt
        )
    if not instances.exists():
        return {
            "found": False,
            "message": f"Aucun bien d'inventaire trouve pour '{designation}'.",
        }
    summary = (
        instances.values('id_ressource__designation', 'statut')
        .annotate(count=Count('id_instance'))
    )
    return {
        "found": True,
        "data": [
            {
                "designation": row['id_ressource__designation'],
                "statut": row['statut'],
                "count": row['count'],
            }
            for row in summary
        ],
    }


def tool_get_instance_by_serial(numero_inventaire: str) -> dict:
    from apps.resources.models import InstanceRessource
    instances = InstanceRessource.objects.filter(
        numero_inventaire__icontains=numero_inventaire
    ).select_related('id_ressource', 'id_service_actuel')[:10]
    if not instances:
        return {
            "found": False,
            "message": f"Aucun bien trouve avec le numero '{numero_inventaire}'.",
        }
    return {
        "found": True,
        "data": [
            {
                "numero_inventaire": i.numero_inventaire,
                "designation": i.id_ressource.designation,
                "statut": i.statut,
                "etat": i.etat,
                "departement_affecte": (
                    i.id_service_actuel.nom_service
                    if i.id_service_actuel else None
                ),
            }
            for i in instances
        ],
    }


def tool_get_movement_history(designation: str) -> dict:
    from apps.resources.models import MouvementStock
    movements = MouvementStock.objects.filter(
        id_ressource__designation__icontains=designation
    )
    if not movements.exists():
        alt = designation[:-1] if designation.endswith('s') else designation + 's'
        movements = MouvementStock.objects.filter(
            id_ressource__designation__icontains=alt
        )
    movements = (
        movements.select_related('id_ressource')
        .order_by('-date_mouvement')[:10]
    )
    if not movements:
        return {
            "found": False,
            "message": f"Aucun mouvement trouve pour '{designation}'.",
        }
    return {
        "found": True,
        "data": [
            {
                "designation": m.id_ressource.designation,
                "type": m.type_mouvement,
                "quantite": m.quantite,
                "date": str(m.date_mouvement),
            }
            for m in movements
        ],
    }


def tool_get_pending_decharges() -> dict:
    from apps.decharge.models import SignatureDecharge
    sigs = SignatureDecharge.objects.filter(
        statut='non_signe'
    ).select_related('id_decharge__id_demande__id_service')
    return {
        "data": [
            {
                "numero": sig.id_decharge.numero_decharge,
                "service": sig.id_decharge.id_demande.id_service.nom_service,
                "date": str(sig.id_decharge.date_generation.date()),
            }
            for sig in sigs
        ]
    }


def tool_get_pending_demands() -> dict:
    from apps.requests.models import Demande
    demandes = Demande.objects.filter(
        statut__in=['en_cours', 'en_instance']
    ).select_related('id_service', 'id_chef_demandeur')
    return {
        "data": [
            {
                "numero": d.numero,
                "service": d.id_service.nom_service,
                "urgence": d.urgence,
                "statut": d.statut,
            }
            for d in demandes
        ]
    }


def tool_get_pending_returns() -> dict:
    from apps.returns.models import RetourMateriel
    retours = RetourMateriel.objects.filter(
        statut='en_attente'
    ).select_related('id_ressource')
    return {
        "data": [
            {
                "designation": r.id_ressource.designation,
                "motif": r.motif_retour,
                "date_retour": str(r.date_retour),
            }
            for r in retours
        ]
    }


def tool_get_deadline_alerts() -> dict:
    from apps.alerts.models import AlerteDelai
    alertes = AlerteDelai.objects.filter(
        acquitte=False
    ).select_related('id_marche')
    return {
        "data": [
            {
                "reference": a.id_marche.reference,
                "type_acquisition": a.id_marche.type_acquisition,
                "niveau": a.niveau_alerte,
                "jours_restants": a.jours_restants,
                "penalite_applicable": a.penalite_applicable,
            }
            for a in alertes
        ]
    }


def tool_get_stock_alerts_list() -> dict:
    from apps.resources.models import Stock
    stocks = Stock.objects.filter(
        quantite_disponible__lte=F('seuil_alerte')
    ).select_related('id_ressource')
    return {
        "data": [
            {
                "designation": s.id_ressource.designation,
                "unite": s.id_ressource.unite_mesure,
                "disponible": s.quantite_disponible,
                "seuil": s.seuil_alerte,
            }
            for s in stocks
        ]
    }


AVAILABLE_TOOLS = {
    "get_stock": lambda args: tool_get_stock(args.get("designation", "")),
    "search_resources": lambda args: tool_search_resources(args.get("query", "")),
    "get_dashboard_summary": lambda args: tool_get_dashboard_summary(),
    "search_inventory_assets": lambda args: tool_search_inventory_assets(args.get("designation", "")),
    "get_instance_by_serial": lambda args: tool_get_instance_by_serial(args.get("numero_inventaire", "")),
    "get_movement_history": lambda args: tool_get_movement_history(args.get("designation", "")),
    "get_pending_decharges": lambda args: tool_get_pending_decharges(),
    "get_pending_demands": lambda args: tool_get_pending_demands(),
    "get_pending_returns": lambda args: tool_get_pending_returns(),
    "get_deadline_alerts": lambda args: tool_get_deadline_alerts(),
    "get_stock_alerts_list": lambda args: tool_get_stock_alerts_list(),
}
