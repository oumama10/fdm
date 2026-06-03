from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('resources', '0036_unite_mesure_choices'),
    ]

    operations = [
        migrations.AddField(
            model_name='ressource',
            name='seuil_alerte',
            field=models.IntegerField(blank=True, null=True),
        ),
    ]
