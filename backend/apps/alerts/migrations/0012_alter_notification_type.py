from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('alerts', '0011_alter_notification_type'),
    ]

    operations = [
        migrations.AlterField(
            model_name='notification',
            name='type',
            field=models.CharField(
                choices=[
                    ('demande_soumise',    'Demande soumise'),
                    ('demande_validee',    'Demande validée'),
                    ('demande_rejetee',    'Demande rejetée'),
                    ('decharge_generee',   'Décharge générée'),
                    ('decharge_signee',    'Décharge signée'),
                    ('retour_enregistre',  'Retour enregistré'),
                    ('retour_traite',      'Retour traité'),
                    ('alerte_stock',       'Alerte stock'),
                    ('alerte_delai',       'Alerte délai livraison'),
                    ('import_staging',     'Import en attente de révision'),
                    ('demande_doyen',      'Demande transmise au Doyen'),
                    ('demande_doyen_avis', 'Avis du Doyen sur une demande'),
                    ('demande_en_instance', 'Demande mise en instance'),
                    ('import_termine',     'Import traité avec succès'),
                    ('alerte_critique',    'Alerte critique système'),
                    ('marche_refuse',      'Marché/BC/don refusé'),
                ],
                db_index=True,
                default='alerte_stock',
                max_length=30,
            ),
        ),
    ]
