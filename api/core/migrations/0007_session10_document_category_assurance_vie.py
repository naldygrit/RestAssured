# Generated for Session 10 — assurance_vie as first-class Document category

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0006_session10_notaire_actions'),
    ]

    operations = [
        migrations.AlterField(
            model_name='document',
            name='category',
            field=models.CharField(
                choices=[
                    ('identity', 'Identité'),
                    ('property', 'Bien immobilier'),
                    ('financial', 'Financier'),
                    ('insurance', 'Assurance'),
                    ('assurance_vie', 'Assurance-vie'),
                    ('legal', 'Acte juridique'),
                    ('personal', 'Personnel'),
                    ('other', 'Autre'),
                ],
                default='other',
                max_length=20,
            ),
        ),
    ]
