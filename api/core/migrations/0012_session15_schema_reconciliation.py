from django.db import migrations, models


def backfill_canal(apps, schema_editor):
    """
    Idempotent backfill: rename legacy vault_type values and derive canal.

    Old → New vault_type:
      gardien_family → proche  (canal = proche)
      gardien_mjpm   → mjpm    (canal = mjpm)
      famille        → proche  (canal = a_self)
      solo           → stays   (canal = a_self or a_plenitude if purchase exists)
      a_deux         → stays   (canal = a_self or a_plenitude if purchase exists)

    Dev DB is empty; this is a staging/prod safety net.
    """
    Vault = apps.get_model("core", "Vault")
    PlenitudePurchase = apps.get_model("core", "PlenitudePurchase")

    vault_ids_with_plenitude = set(
        PlenitudePurchase.objects.values_list("vault_id", flat=True)
    )

    for vault in Vault.objects.all():
        if vault.vault_type == "gardien_family":
            vault.vault_type = "proche"
            vault.canal = "proche"
        elif vault.vault_type == "gardien_mjpm":
            vault.vault_type = "mjpm"
            vault.canal = "mjpm"
        elif vault.vault_type == "famille":
            vault.vault_type = "proche"
            vault.canal = "a_self"
        else:
            # solo or a_deux — canal derived from PlenitudePurchase existence
            vault.canal = "a_plenitude" if vault.id in vault_ids_with_plenitude else "a_self"
        vault.save(update_fields=["vault_type", "canal"])


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0011_session14_arweave"),
    ]

    operations = [
        # 1. Add new fields with safe defaults so existing rows are valid immediately.
        migrations.AddField(
            model_name="vault",
            name="canal",
            field=models.CharField(
                choices=[
                    ("a_self", "A self (en ligne)"),
                    ("a_plenitude", "À Plénitude"),
                    ("proche", "Proche"),
                    ("direct", "Direct (notaire)"),
                    ("mjpm", "MJPM"),
                ],
                default="a_self",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="vault",
            name="plenitude_chosen",
            field=models.BooleanField(
                default=False,
                help_text="True once the Plénitude add-on has been purchased. Required to seal vault_type=proche or canal=direct.",
            ),
        ),
        migrations.AddField(
            model_name="vault",
            name="notaire_confirmed",
            field=models.BooleanField(
                default=False,
                help_text="True once the partner notaire has confirmed the Plénitude appointment. Gates Shard C ceremony delivery.",
            ),
        ),
        # 2. Backfill vault_type renames and canal derivation.
        migrations.RunPython(backfill_canal, noop),
        # 3. Update vault_type choices metadata (no DB constraint change — Postgres TEXT).
        migrations.AlterField(
            model_name="vault",
            name="vault_type",
            field=models.CharField(
                choices=[
                    ("solo", "Solo"),
                    ("a_deux", "À deux"),
                    ("proche", "Proche"),
                    ("mjpm", "MJPM"),
                ],
                max_length=20,
            ),
        ),
    ]
