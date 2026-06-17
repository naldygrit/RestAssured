# Generated for Session 10 — notaire onboarding audit log actions

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0005_session9_audit_log_actions'),
    ]

    operations = [
        migrations.AlterField(
            model_name='auditlog',
            name='action',
            field=models.CharField(
                choices=[
                    ('vault_created', 'Coffre créé'),
                    ('vault_sealed', 'Coffre scellé'),
                    ('document_uploaded', 'Document ajouté'),
                    ('document_deleted', 'Document supprimé'),
                    ('beneficiary_added', 'Bénéficiaire désigné'),
                    ('beneficiary_removed', 'Bénéficiaire retiré'),
                    ('ownership_granted', 'Accès accordé'),
                    ('purchase_completed', 'Achat finalisé'),
                    ('surveillance_activated', 'Surveillance Active activée'),
                    ('heartbeat_confirmed', 'Heartbeat confirmé'),
                    ('death_declared', 'Décès déclaré'),
                    ('key_reconstructed', 'Clé reconstruite'),
                    ('heir_access_granted', 'Accès héritier accordé'),
                    ('mek_generated', 'Clé maître générée'),
                    ('shard_a_stored', 'Shard A stocké (appareil)'),
                    ('shard_b_escrowed', 'Shard B en dépôt (serveur)'),
                    ('shard_c_transmitted', 'Shard C transmis (notaire)'),
                    ('notaire_registered', 'Notaire inscrit'),
                    ('notaire_assigned', 'Notaire assigné au coffre'),
                    ('stripe_onboarding_complete', 'Onboarding Stripe finalisé'),
                ],
                max_length=50,
            ),
        ),
    ]
