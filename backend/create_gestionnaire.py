import django, os
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.base")
django.setup()

from apps.users.models import Utilisateur, Role, Service

# Get or create gestionnaire_magasin role
role_gest, _ = Role.objects.get_or_create(nom_role="gestionnaire_magasin")

# Get a service to assign to (e.g., Administration)
try:
    svc_admin = Service.objects.get(id_service=1)
except Service.DoesNotExist:
    svc_admin = None

# Delete existing user if any
Utilisateur.objects.filter(email="gestionnaire@fdm.com").delete()

# Create user
u = Utilisateur.objects.create_user(
    email="gestionnaire@fdm.com",
    password="Gest1234!",
    nom_complet="Gestionnaire Magasin",
)
u.id_role = role_gest
u.id_service = svc_admin
u.save()

print("=== Gestionnaire account created ===")
print("Email   :", u.email)
print("Password: Gest1234!")
print("Role    :", u.id_role)
if u.id_service:
    print(f"Service : {u.id_service.nom_service}")
else:
    print("Service : None")
