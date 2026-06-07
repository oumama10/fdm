import django
import os
import sys
from dotenv import load_dotenv

load_dotenv(r"c:\Users\n\fdm\backend\.env")
sys.path.append(r"c:\Users\n\fdm\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")
django.setup()

from apps.users.models import Utilisateur

u_gest = Utilisateur.objects.filter(email="gestionnaire@test.com").first()
if u_gest:
    u_gest.set_password("Gest1234!")
    u_gest.save()
    print("Reset password for gestionnaire@test.com to 'Gest1234!'")
else:
    print("gestionnaire@test.com not found!")
