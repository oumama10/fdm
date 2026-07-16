from django.urls import path
from rest_framework.routers import DefaultRouter

from .views_auth import MeView
from .views import (
	BatimentViewSet,
	BeneficiaireViewSet,
	EtablissementConfigView,
	EtablissementViewSet,
	FournisseurViewSet,
	JournalAuditViewSet,
	RoleViewSet,
	ServiceViewSet,
	TypeBeneficiaireViewSet,
	TypeServiceViewSet,
	UtilisateurViewSet,
)


router = DefaultRouter()
router.register("utilisateurs", UtilisateurViewSet, basename="utilisateur")
router.register("etablissements", EtablissementViewSet, basename="etablissement")
router.register("batiments", BatimentViewSet, basename="batiment")
router.register("services", ServiceViewSet, basename="service")
router.register("beneficiaires", BeneficiaireViewSet, basename="beneficiaire")
router.register("roles", RoleViewSet, basename="role")
router.register("journal-audit", JournalAuditViewSet, basename="journal-audit")
router.register("fournisseurs", FournisseurViewSet, basename="fournisseur")
router.register("types-service", TypeServiceViewSet, basename="type-service")
router.register("types-beneficiaire", TypeBeneficiaireViewSet, basename="type-beneficiaire")


urlpatterns = [
	# Auth routes (login/refresh/logout) are declared in config/urls.py under /api/auth/.
	# Only user-profile endpoints live here.
	path("me/", MeView.as_view(), name="auth-me"),
	path("etablissement/config/", EtablissementConfigView.as_view(), name="etablissement-config"),
] + router.urls