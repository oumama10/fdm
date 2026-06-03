import django, os
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.base")
django.setup()

from apps.users.models import Role

print("=== Existing roles ===")
for r in Role.objects.all():
    print(f"  id={r.id_role}  nom={r.nom_role}")

# Seed all roles from ROLE_CHOICES
ROLES = ["service_financiere", "gestionnaire_magasin", "chef_service", "admin"]
for nom in ROLES:
    obj, created = Role.objects.get_or_create(nom_role=nom)
    print(f"  {'CREATED' if created else 'EXISTS '} -> {nom}")

print("\n=== Final roles ===")
for r in Role.objects.all():
    print(f"  id={r.id_role}  nom={r.nom_role}")
