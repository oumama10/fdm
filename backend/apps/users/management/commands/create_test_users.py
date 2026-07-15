from django.core.management.base import BaseCommand
from apps.users.models import Utilisateur, Role, Service

class Command(BaseCommand):
    help = 'Create test users for all roles'

    def handle(self, *args, **options):
        # Create roles
        roles_data = [
            ("service_financiere", "Financial Service"),
            ("gestionnaire_magasin", "Warehouse Manager"),
            ("chef_service", "Service Chief"),
            ("admin", "Administrator"),
            ("doyen", "Doyen"),
        ]

        roles = {}
        for role_name, desc in roles_data:
            role, _ = Role.objects.get_or_create(nom_role=role_name, defaults={"description": desc})
            roles[role_name] = role

        # Create a default service
        service, _ = Service.objects.get_or_create(
            nom_service="Administration",
            defaults={"description": "Default admin service"}
        )

        # User data
        users_data = [
            ("financiere@test.com", "financiere123", "Alice Financière", "service_financiere"),
            ("gestionnaire@test.com", "gestionnaire123", "Bob Gestionnaire", "gestionnaire_magasin"),
            ("chef@test.com", "chef123", "Charlie Chef", "chef_service"),
            ("admin@test.com", "admin123", "Admin User", "admin"),
            ("doyen@test.com", "doyen123", "Daniel Doyen", "doyen"),
        ]

        self.stdout.write("\n" + "="*60)
        self.stdout.write("CREATING TEST USERS FOR ALL ROLES")
        self.stdout.write("="*60 + "\n")

        for email, password, nom_complet, role_name in users_data:
            user, created = Utilisateur.objects.get_or_create(
                email=email,
                defaults={
                    "nom_complet": nom_complet,
                    "id_role": roles[role_name],
                    "id_service": service,
                    "is_staff": (role_name == "admin"),
                }
            )
            if not created:
                user.nom_complet = nom_complet
                user.id_role = roles[role_name]
                user.is_staff = (role_name == "admin")
                user.save()
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(f"[OK] {role_name.upper()}"))
            self.stdout.write(f"  Email:    {email}")
            self.stdout.write(f"  Password: {password}")
            self.stdout.write(f"  Name:     {nom_complet}\n")

        self.stdout.write("="*60)
        self.stdout.write(self.style.SUCCESS("ALL USERS CREATED SUCCESSFULLY!"))
        self.stdout.write("="*60 + "\n")
