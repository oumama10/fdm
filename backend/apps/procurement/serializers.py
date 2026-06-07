from rest_framework import serializers
from django.db.models import Count, Q

from .models import (
    ImportExcelBC,
    LotArticle,
    MarcheBC,
    MarcheEtape,
    StagingItem,
)


# ---------------------------------------------------------------------------
# Nested read helpers
# ---------------------------------------------------------------------------


class _FournisseurBriefSerializer(serializers.Serializer):
    """Read-only representation of Fournisseur: {id_fournisseur, nom_societe}."""

    id_fournisseur = serializers.IntegerField()
    nom_societe = serializers.CharField()
    email = serializers.EmailField(required=False, allow_blank=True)
    telephone = serializers.CharField(required=False, allow_blank=True)


class _UtilisateurBriefSerializer(serializers.Serializer):
    id_utilisateur = serializers.IntegerField()
    nom_complet = serializers.CharField()
    email = serializers.EmailField(required=False, allow_blank=True)


class _RessourceBriefSerializer(serializers.Serializer):
    """Read-only representation of Ressource for LotArticle nesting."""

    id_ressource = serializers.IntegerField()
    designation = serializers.CharField()
    unite_mesure = serializers.CharField()
    is_consommable = serializers.SerializerMethodField()
    categorie = serializers.SerializerMethodField()

    def get_is_consommable(self, obj):
        return obj.is_consommable

    def get_categorie(self, obj):
        sc = obj.id_sous_categorie
        if sc:
            return sc.nom_sous_categorie
        c = obj.id_categorie
        if c:
            return c.nom_categorie
        return None


# ---------------------------------------------------------------------------
# MarcheEtape
# ---------------------------------------------------------------------------


class MarcheEtapeSerializer(serializers.ModelSerializer):
    class Meta:
        model = MarcheEtape
        fields = [
            "id_etape",
            "ordre",
            "nom_etape",
            "statut",
            "date_debut",
            "date_fin",
            "commentaire",
            "id_marche",
            "id_modifie_par",
        ]
        read_only_fields = ["id_etape"]


# ---------------------------------------------------------------------------
# MarcheBC
# ---------------------------------------------------------------------------


class MarcheBCSerializer(serializers.ModelSerializer):
    fournisseur = _FournisseurBriefSerializer(source="id_fournisseur", read_only=True)
    rejete_par = _UtilisateurBriefSerializer(source="id_rejete_par", read_only=True)
    etapes = MarcheEtapeSerializer(many=True, read_only=True)
    import_excel = serializers.SerializerMethodField()

    class Meta:
        model = MarcheBC
        fields = [
            "id_marche",
            "reference",
            "type_acquisition",
            "source",
            "date_creation",
            "delai_reception_jours",
            "date_livraison_prevue",
            "statut",
            "date_rejet",
            "id_rejete_par",
            "rejete_par",
            "fichier_cps",
            "id_fournisseur",
            "fournisseur",
            "id_cree_par",
            "etapes",
            "import_excel",
            "type_donateur",
            "nom_donateur",
            "organisme_donateur",
            "contact_donateur",
            "motif_rejet",
            "date_attribution",
            "marque",
            "comite_conformite",
        ]
        read_only_fields = [
            "id_marche",
            "date_creation",
            "delai_reception_jours",
            "date_rejet",
            "id_rejete_par",
            "etapes",
        ]

    def get_import_excel(self, obj):
        import_obj = getattr(obj, "import_excel", None)
        if not import_obj:
            return None
        return {
            "id_import": import_obj.id_import,
            "titre_fichier": import_obj.titre_fichier,
            "statut_import": import_obj.statut_import,
            "file_type": import_obj.file_type,
            "reference_document": import_obj.reference_document,
            "fournisseur_denomination": import_obj.fournisseur_denomination,
            "fournisseur_telephone": import_obj.fournisseur_telephone,
            "fournisseur_email": import_obj.fournisseur_email,
            "fournisseur_adresse": import_obj.fournisseur_adresse,
            "delai_execution": import_obj.delai_execution,
            "observations": import_obj.observations,
        }


# ---------------------------------------------------------------------------
# ImportExcelBC
# ---------------------------------------------------------------------------


class ImportExcelBCSerializer(serializers.ModelSerializer):
    staging_items_count = serializers.SerializerMethodField()

    class Meta:
        model = ImportExcelBC
        fields = [
            "id_import",
            "fichier_excel_original",
            "titre_fichier",
            "date_import",
            "reference_document",
            "fournisseur_denomination",
            "fournisseur_telephone",
            "fournisseur_email",
            "fournisseur_adresse",
            "delai_execution",
            "statut_import",
            "file_type",
            "source_type",
            "observations",
            "id_marche",
            "id_importe_par",
            "staging_items_count",
            "date_attribution",
            "marque",
            "comite_conformite",
        ]
        read_only_fields = ["id_import", "date_import", "statut_import", "id_importe_par"]

    date_attribution = serializers.DateField(required=False, allow_null=True)
    marque = serializers.CharField(required=False, allow_blank=True)
    comite_conformite = serializers.CharField(required=False, allow_blank=True)

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        if instance.id_marche:
            ret["date_attribution"] = instance.id_marche.date_attribution
            ret["marque"] = instance.id_marche.marque
            ret["comite_conformite"] = instance.id_marche.comite_conformite
        return ret

    def update(self, instance, validated_data):
        marche_data = {}
        if "date_attribution" in validated_data:
            marche_data["date_attribution"] = validated_data.pop("date_attribution")
        if "marque" in validated_data:
            marche_data["marque"] = validated_data.pop("marque")
        if "comite_conformite" in validated_data:
            marche_data["comite_conformite"] = validated_data.pop("comite_conformite")
            
        instance = super().update(instance, validated_data)
        
        if marche_data and instance.id_marche:
            for k, v in marche_data.items():
                setattr(instance.id_marche, k, v)
            instance.id_marche.save(update_fields=list(marche_data.keys()))
            
        return instance

    def get_staging_items_count(self, obj) -> int:
        return obj.staging_items.count()


class ImportExcelBCStatusSerializer(serializers.ModelSerializer):
    staging_items_count = serializers.SerializerMethodField()
    staging_items_approved_count = serializers.SerializerMethodField()

    class Meta:
        model = ImportExcelBC
        fields = [
            "id_import",
            "id_marche",
            "titre_fichier",
            "date_import",
            "reference_document",
            "fournisseur_denomination",
            "fournisseur_telephone",
            "fournisseur_email",
            "fournisseur_adresse",
            "delai_execution",
            "statut_import",
            "file_type",
            "observations",
            "staging_items_count",
            "staging_items_approved_count",
            "date_attribution",
            "marque",
            "comite_conformite",
        ]
        read_only_fields = fields

    date_attribution = serializers.DateField(source="id_marche.date_attribution", read_only=True)
    marque = serializers.CharField(source="id_marche.marque", read_only=True)
    comite_conformite = serializers.CharField(source="id_marche.comite_conformite", read_only=True)

    def _get_counts(self, obj):
        counts = getattr(obj, "_staging_counts", None)
        if counts is not None:
            return counts

        counts = obj.staging_items.aggregate(
            total=Count("id_staging"),
            approved=Count("id_staging", filter=Q(statut="approuve")),
        )
        obj._staging_counts = counts
        return counts

    def get_staging_items_count(self, obj) -> int:
        return self._get_counts(obj).get("total", 0)

    def get_staging_items_approved_count(self, obj) -> int:
        return self._get_counts(obj).get("approved", 0)


# ---------------------------------------------------------------------------
# StagingItem
# ---------------------------------------------------------------------------


class StagingItemSerializer(serializers.ModelSerializer):
    needs_review = serializers.BooleanField(read_only=True)
    categorie_suggeree = serializers.SerializerMethodField()

    def get_categorie_suggeree(self, obj):
        if obj.id_sous_categorie_suggeree:
            return obj.id_sous_categorie_suggeree.id_categorie.nom_categorie
        if obj.id_categorie_suggeree:
            return obj.id_categorie_suggeree.nom_categorie
        return None

    class Meta:
        model = StagingItem
        fields = [
            "id_staging",
            "designation_brute",
            "description",
            "designation_normalisee",
            "quantite",
            "type_detecte",
            "statut",
            "correction_gestionnaire",
            "motif_rejet",
            "commentaire_rejet",
            "prix_unitaire_ht",
            "prix_total_ht",
            "unite",
            "seuil_alerte",
            "id_import",
            "id_type_suggeree",
            "id_sous_categorie_suggeree",
            "id_categorie_suggeree",
            "categorie_suggeree",
            "id_ressource_liee",
            "needs_review",
        ]
        read_only_fields = [
            "id_staging",
            "designation_brute",
            "id_import",
            "needs_review",
        ]

    def validate(self, attrs):
        incoming_statut = attrs.get("statut")
        if incoming_statut == "approuve":
            designation = attrs.get("designation_normalisee")
            if not designation and self.instance:
                designation = self.instance.designation_normalisee
            if not designation or not designation.strip():
                raise serializers.ValidationError(
                    {
                        "designation_normalisee": (
                            "Ce champ est obligatoire pour approuver un article."
                        )
                    }
                )
        
        seuil = attrs.get("seuil_alerte")
        if seuil is not None and seuil < 0:
            raise serializers.ValidationError(
                {"seuil_alerte": "Le seuil d'alerte doit être un entier positif ou null."}
            )
        return attrs


# ---------------------------------------------------------------------------
# LotArticle
# ---------------------------------------------------------------------------


class LotArticleSerializer(serializers.ModelSerializer):
    ressource = _RessourceBriefSerializer(source="id_ressource", read_only=True)

    class Meta:
        model = LotArticle
        fields = [
            "id_lot",
            "numero_lot",
            "designation",
            "quantite_commandee",
            "quantite_recue",
            "observation",
            "id_marche",
            "id_ressource",
            "ressource",
        ]
        read_only_fields = ["id_lot"]
