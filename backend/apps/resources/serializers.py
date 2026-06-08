from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from .models import (
    Categorie,
    InstanceRessource,
    MouvementStock,
    Ressource,
    SousCategorie,
    Stock,
    TypeArticle,
)
from .utils import normalize_key, normalize_sous_categorie_name


class TypeArticleSerializer(serializers.ModelSerializer):
    class Meta:
        model = TypeArticle
        fields = ["id_type_article", "nom_categorie", "description", "actif"]
        read_only_fields = ["id_type_article"]


class CategorieSerializer(serializers.ModelSerializer):
    type_article = TypeArticleSerializer(source="id_type", read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)

    class Meta:
        model = Categorie
        fields = ["id_categorie", "nom_categorie", "description", "actif", "id_type", "type_article", "updated_at"]


class SousCategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model = SousCategorie
        fields = [
            "id_sous_categorie",
            "nom_sous_categorie",
            "id_categorie",
        ]

    def validate(self, attrs):
        nom_sous_categorie = attrs.get(
            "nom_sous_categorie",
            getattr(self.instance, "nom_sous_categorie", ""),
        )
        id_categorie = attrs.get(
            "id_categorie",
            getattr(self.instance, "id_categorie", None),
        )

        normalized_name = normalize_sous_categorie_name(nom_sous_categorie)
        attrs["nom_sous_categorie"] = normalized_name

        if id_categorie and normalized_name:
            normalized_key = normalize_key(normalized_name)
            existing = SousCategorie.objects.filter(id_categorie=id_categorie)
            if self.instance:
                existing = existing.exclude(pk=self.instance.pk)

            if any(
                normalize_key(item.nom_sous_categorie) == normalized_key
                for item in existing
            ):
                raise ValidationError(
                    {
                        "nom_sous_categorie": (
                            "Une sous-categorie normalisee identique existe deja pour cette categorie."
                        )
                    }
                )

        return attrs


class RessourceSerializer(serializers.ModelSerializer):
    type_article = TypeArticleSerializer(source="id_type", read_only=True)
    categorie = CategorieSerializer(source="id_categorie", read_only=True)
    sous_categorie = SousCategorieSerializer(source="id_sous_categorie", read_only=True)
    is_consommable = serializers.BooleanField(read_only=True)
    is_bien_inventaire = serializers.BooleanField(read_only=True)
    instances_en_stock = serializers.IntegerField(read_only=True)
    est_en_alerte = serializers.SerializerMethodField()
    initial_quantite = serializers.IntegerField(required=False, write_only=True, default=0, min_value=0)

    def get_est_en_alerte(self, obj):
        return obj.est_en_alerte

    class Meta:
        model = Ressource
        fields = [
            "id_ressource",
            "designation",
            "marque",
            "description",
            "unite_mesure",
            "seuil_alerte",
            "est_en_alerte",
            "instances_en_stock",
            "id_type",
            "type_article",
            "id_categorie",
            "categorie",
            "id_sous_categorie",
            "sous_categorie",
            "is_consommable",
            "is_bien_inventaire",
            "initial_quantite",
        ]

    def create(self, validated_data):
        initial_quantite = validated_data.pop("initial_quantite", 0)
        instance = super().create(validated_data)

        if initial_quantite > 0:
            from apps.resources.models import Stock, InstanceRessource, MouvementStock
            from datetime import date
            
            if instance.is_consommable:
                stock, _ = Stock.objects.get_or_create(
                    id_ressource=instance,
                    defaults={"seuil_alerte": instance.seuil_alerte}
                )
                stock.quantite_disponible = initial_quantite
                stock.save(update_fields=["quantite_disponible"])
                
                MouvementStock.objects.create(
                    type_mouvement="entree",
                    quantite=initial_quantite,
                    id_ressource=instance,
                    observation="Stock initial lors de la création de l'article."
                )
            else:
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

                new_instances = []
                for i in range(initial_quantite):
                    seq = str(max_num + i + 1).zfill(4)
                    new_instances.append(
                        InstanceRessource(
                            id_ressource=instance,
                            numero_inventaire=f'INV-{yyyy}-{seq}',
                            statut="en_stock",
                            etat="neuf",
                            date_acquisition=date.today(),
                            observation="Stock initial lors de la création de l'article."
                        )
                    )
                if new_instances:
                    InstanceRessource.objects.bulk_create(new_instances)
                
                MouvementStock.objects.create(
                    type_mouvement="entree",
                    quantite=initial_quantite,
                    id_ressource=instance,
                    observation="Stock initial lors de la création de l'article."
                )
        return instance

    def update(self, instance, validated_data):
        instance = super().update(instance, validated_data)
        # Keep Stock.seuil_alerte in sync for consommables (used by stock alert queries)
        if instance.is_consommable and "seuil_alerte" in validated_data:
            try:
                instance.stock.seuil_alerte = validated_data["seuil_alerte"]
                instance.stock.save(update_fields=["seuil_alerte"])
            except Exception:
                pass
        return instance


class StockSerializer(serializers.ModelSerializer):
    quantite_reelle = serializers.IntegerField(read_only=True)
    est_en_alerte = serializers.BooleanField(read_only=True)
    ressource = RessourceSerializer(source="id_ressource", read_only=True)

    class Meta:
        model = Stock
        fields = [
            "id_stock",
            "id_ressource",
            "ressource",
            "quantite_disponible",
            "quantite_reservee",
            "quantite_reelle",
            "seuil_alerte",
            "est_en_alerte",
            "updated_at",
        ]
        read_only_fields = ["id_stock", "updated_at", "quantite_reelle"]


class _EtablissementBriefSerializer(serializers.Serializer):
    id_etablissement = serializers.IntegerField()
    nom = serializers.CharField()


class _BatimentBriefSerializer(serializers.Serializer):
    id_batiment = serializers.IntegerField()
    nom = serializers.CharField()


class _ServiceBriefSerializer(serializers.Serializer):
    id_service = serializers.IntegerField()
    nom_service = serializers.CharField()
    id_batiment = _BatimentBriefSerializer(read_only=True)


class _BeneficiaireBriefSerializer(serializers.Serializer):
    id_beneficiaire = serializers.IntegerField()
    nom = serializers.CharField()
    type_beneficiaire = serializers.SerializerMethodField()

    def get_type_beneficiaire(self, obj):
        if obj.id_type_beneficiaire:
            return obj.id_type_beneficiaire.nom
        return None


class _MarcheBriefSerializer(serializers.Serializer):
    id_marche = serializers.IntegerField()
    reference = serializers.CharField()
    date_creation = serializers.DateField(allow_null=True)
    date_livraison_prevue = serializers.DateField(allow_null=True)


class _LotBriefSerializer(serializers.Serializer):
    id_lot = serializers.IntegerField()
    numero_lot = serializers.IntegerField()
    id_marche = _MarcheBriefSerializer(read_only=True)


class InstanceRessourceSerializer(serializers.ModelSerializer):
    ressource = RessourceSerializer(source="id_ressource", read_only=True)
    lieu_affectation = serializers.SerializerMethodField()
    service_actuel = _ServiceBriefSerializer(source="id_service_actuel", read_only=True)
    destinataire = _BeneficiaireBriefSerializer(source="id_destinataire", read_only=True)
    date_acquisition_display = serializers.SerializerMethodField()
    reference_marche = serializers.CharField(required=False, allow_null=True)
    id_lot = _LotBriefSerializer(read_only=True)

    class Meta:
        model = InstanceRessource
        fields = [
            "id_instance",
            "numero_inventaire",
            "date_acquisition",
            "date_acquisition_display",
            "valeur_acquisition",
            "statut",
            "etat",
            "type_affectation",
            "date_derniere_affectation",
            "observation",
            "id_ressource",
            "ressource",
            "id_lieu_affectation",
            "lieu_affectation",
            "id_service_actuel",
            "service_actuel",
            "id_destinataire",
            "destinataire",
            "id_lot",
            "reference_marche",
        ]

    def get_lieu_affectation(self, obj):
        etab = obj.id_lieu_affectation
        if not etab:
            svc = obj.id_service_actuel
            etab = (
                svc
                and getattr(svc, "id_batiment", None)
                and getattr(svc.id_batiment, "id_etablissement", None)
            ) or None
        if etab:
            return {"id_etablissement": etab.pk, "nom": etab.nom}
        return None

    def get_date_acquisition_display(self, obj):
        if obj.date_acquisition:
            return obj.date_acquisition
        lot = getattr(obj, "id_lot", None)
        marche = getattr(lot, "id_marche", None) if lot else None
        if marche and marche.date_creation:
            return marche.date_creation
        if marche and marche.date_livraison_prevue:
            return marche.date_livraison_prevue
        return None

    def create(self, validated_data):
        """Auto-generate numero_inventaire if not provided"""
        from datetime import date
        
        ref_marche = validated_data.pop("reference_marche", None)
        id_ressource = validated_data.get("id_ressource")

        if ref_marche and id_ressource:
            validated_data["id_lot"] = self._get_or_create_lot_by_ref(ref_marche, id_ressource)

        # Auto-generate numero_inventaire if empty
        if not validated_data.get('numero_inventaire'):
            current_year = date.today().year
            yyyy = str(current_year)
            
            # Get the highest existing number for this year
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
            
            seq = str(max_num + 1).zfill(4)
            validated_data['numero_inventaire'] = f'INV-{yyyy}-{seq}'
        
        instance = super().create(validated_data)
        return instance

    def update(self, instance, validated_data):
        has_ref = "reference_marche" in validated_data
        ref_marche = validated_data.pop("reference_marche", None)

        if ref_marche:
            id_ressource = validated_data.get("id_ressource", instance.id_ressource)
            validated_data["id_lot"] = self._get_or_create_lot_by_ref(ref_marche, id_ressource)
        elif has_ref:
            validated_data["id_lot"] = None

        return super().update(instance, validated_data)

    def _get_or_create_lot_by_ref(self, ref_marche, id_ressource):
        from apps.procurement.models import LotArticle, MarcheBC
        from django.db.models import Max

        ref_str = ref_marche.strip()
        if not ref_str:
            return None

        marche, _ = MarcheBC.objects.get_or_create(
            reference=ref_str,
            defaults={"type_acquisition": "marche", "statut": "receptionne_et_stocke"}
        )

        lot = LotArticle.objects.filter(id_marche=marche, id_ressource=id_ressource).first()
        if lot:
            return lot

        max_lot = LotArticle.objects.filter(id_marche=marche).aggregate(Max("numero_lot"))["numero_lot__max"]
        next_num = (max_lot or 0) + 1

        lot = LotArticle.objects.create(
            id_marche=marche,
            id_ressource=id_ressource,
            numero_lot=next_num,
            quantite_commandee=1,
            quantite_recue=1,
            designation=id_ressource.designation,
        )
        return lot


class MouvementStockSerializer(serializers.ModelSerializer):
    reference = serializers.SerializerMethodField()
    lieu_affectation = serializers.SerializerMethodField()
    service_affectation = serializers.SerializerMethodField()
    destinataire_affectation = serializers.SerializerMethodField()

    class Meta:
        model = MouvementStock
        fields = [
            "id_mouvement",
            "type_mouvement",
            "quantite",
            "date_mouvement",
            "reference",
            "id_ressource",
            "id_instance_ressource",
            "lieu_affectation",
            "service_affectation",
            "destinataire_affectation",
        ]
        read_only_fields = ["id_mouvement", "date_mouvement", "reference"]

    def _get_source(self, obj):
        if hasattr(obj, "_preloaded_source"):
            return obj._preloaded_source, getattr(obj, "_preloaded_source_model", "")
        if obj.source is None:
            return None, ""
        return obj.source, (obj.content_type.model if obj.content_type else "")

    def get_reference(self, obj) -> str | None:
        source, model = self._get_source(obj)
        if source is None:
            return None
        try:
            if model == "lignedecharge":
                decharge = getattr(source, "id_decharge", None)
                if decharge:
                    return decharge.numero_decharge
            if model == "lotarticle":
                marche = getattr(source, "id_marche", None)
                if marche:
                    import_excel = getattr(marche, "import_excel", None)
                    if import_excel and import_excel.reference_document:
                        return import_excel.reference_document
                    return marche.reference
        except Exception:
            pass
        return None

    def _get_demande_for_sortie(self, obj):
        if obj.type_mouvement != "sortie":
            return None
        source, model = self._get_source(obj)
        if model != "lignedecharge" or source is None:
            return None
        try:
            return source.id_decharge.id_demande
        except Exception:
            return None

    def get_lieu_affectation(self, obj) -> str | None:
        demande = self._get_demande_for_sortie(obj)
        if demande is None:
            return None
        try:
            svc = demande.id_service
            etab = (
                svc
                and getattr(svc, "id_batiment", None)
                and getattr(svc.id_batiment, "id_etablissement", None)
            ) or None
            return etab.nom if etab else None
        except Exception:
            return None

    def get_service_affectation(self, obj) -> str | None:
        demande = self._get_demande_for_sortie(obj)
        if demande is None:
            return None
        try:
            return demande.id_service.nom_service
        except Exception:
            return None

    def get_destinataire_affectation(self, obj) -> str | None:
        demande = self._get_demande_for_sortie(obj)
        if demande is None:
            return None
        try:
            return demande.id_beneficiaire.nom
        except Exception:
            return None
