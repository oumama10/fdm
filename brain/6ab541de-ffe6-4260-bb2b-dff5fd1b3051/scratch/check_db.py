import django
import os
import sys

# Load environment variables from .env file
from dotenv import load_dotenv
load_dotenv(r"c:\Users\n\fdm\backend\.env")

sys.path.append(r"c:\Users\n\fdm\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")
django.setup()

from django.db import connection

with connection.cursor() as cursor:
    # Get columns
    cursor.execute("""
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'procurement_stagingitem'
    """)
    print("COLUMNS:")
    for row in cursor.fetchall():
        print(row)
        
    # Get indexes
    cursor.execute("""
        SELECT indexname, indexdef 
        FROM pg_indexes 
        WHERE tablename = 'procurement_stagingitem'
    """)
    print("\nINDEXES:")
    for row in cursor.fetchall():
        print(row)
        
    # Get foreign keys/relations
    cursor.execute("""
        SELECT conname, pg_get_constraintdef(oid) 
        FROM pg_constraint 
        WHERE conrelid = 'procurement_stagingitem'::regclass
    """)
    print("\nCONSTRAINTS:")
    for row in cursor.fetchall():
        print(row)
