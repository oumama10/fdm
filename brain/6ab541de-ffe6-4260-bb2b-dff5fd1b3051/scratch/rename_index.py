import django
import os
import sys
from dotenv import load_dotenv

load_dotenv(r"c:\Users\n\fdm\backend\.env")
sys.path.append(r"c:\Users\n\fdm\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")
django.setup()

from django.db import connection

with connection.cursor() as cursor:
    cursor.execute("""
        ALTER INDEX IF EXISTS procurement_stagingitem_id_categorie_suggeree_id_ff38c54b 
        RENAME TO procurement_stagingitem_id_type_suggeree_id_ff38c54b;
    """)
    print("Index renamed successfully!")
