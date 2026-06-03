import django, os
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.base")
django.setup()

from apps.users.models import Utilisateur, Role

# Get or create admin role
role_admin, _ = Role.objects.get_or_create(nom_role="admin")

# Delete existing admin if any
Utilisateur.objects.filter(email="admin@fdm.com").delete()

# Create superuser
u = Utilisateur.objects.create_superuser(
    email="admin@fdm.com",
    password="Admin1234!",
    nom_complet="Administrateur",
)
u.id_role = role_admin
u.is_staff = True
u.save()

print("=== Admin account created ===")
print("Email   :", u.email)
print("Password: Admin1234!")
print("Role    :", u.id_role)
print("Staff   :", u.is_staff)
print("Super   :", u.is_superuser)
