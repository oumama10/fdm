import django, os
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.base")
django.setup()

from apps.users.models import Utilisateur, Role

# Get or create chef_service role
role_chef, _ = Role.objects.get_or_create(nom_role="chef_service")

# Delete existing user if any
Utilisateur.objects.filter(email="chef@fdm.com").delete()

# Create user
u = Utilisateur.objects.create_user(
    email="chef@fdm.com",
    password="Chef1234!",
    nom_complet="Chef de Service",
)
u.id_role = role_chef
u.save()

print("=== Chef de service account created ===")
print("Email   :", u.email)
print("Password: Chef1234!")
print("Role    :", u.id_role)
