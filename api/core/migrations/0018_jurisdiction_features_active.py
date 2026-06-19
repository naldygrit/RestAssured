"""
Session 22b — features_active field + asset_jurisdictions + sn/ci seed.

1. Adds features_active BooleanField to JurisdictionConfig (default False).
2. Adds asset_jurisdictions ArrayField to Vault (default list, blank).
3. Data migration:
   - Sets features_active=True on fr, lu, be-fr.
   - Appends 2021 Article 913 legal flag to lu and be-fr notes.
   - Seeds Senegal (sn, features_active=True) and Ivory Coast (ci, features_active=False).

# Ivory Coast (ci) features_active intentionally False.
# EU AML high-risk as of June 2025. Do not set True
# without legal sign-off. See JurisdictionConfig notes.

Reversible:
  - Sets features_active=False on all rows.
  - Removes asset_jurisdictions from Vault.
  - Deletes sn and ci rows from JurisdictionConfig.
  - Removes the Article 913 warning appends from lu/be-fr notes.
"""

from django.db import migrations, models

_ARTICLE_913_LU = (
    "\nfeatures_active=True: Luxembourg asset detection "
    "for French users with Luxembourg property. "
    "LEGAL FLAG (2021 Article 913 amendment, confirmed "
    "Cour d'appel de Versailles November 2025): professio "
    "juris does not prevent French children claiming "
    "compensatory levy on French-sited assets even where "
    "Luxembourg law governs the succession. Flag this in "
    "document checklist for vaults with lu in "
    "asset_jurisdictions."
)

_ARTICLE_913_BE_FR = (
    "\nfeatures_active=True: Belgian asset detection "
    "for French users with Belgian property. "
    "LEGAL FLAG: same 2021 Article 913 risk applies — "
    "Belgium is EU, so French children with EU connection "
    "may claim compensatory levy on French-sited assets."
)


def apply_features_active(apps, schema_editor):
    JurisdictionConfig = apps.get_model("core", "JurisdictionConfig")

    # Set features_active=True on fr, lu, be-fr
    JurisdictionConfig.objects.filter(code="fr").update(features_active=True)
    JurisdictionConfig.objects.filter(code="lu").update(features_active=True)
    JurisdictionConfig.objects.filter(code="be-fr").update(features_active=True)

    # Append Article 913 legal flag to lu notes
    lu = JurisdictionConfig.objects.filter(code="lu").first()
    if lu:
        lu.notes = lu.notes + _ARTICLE_913_LU
        lu.save()

    # Append Article 913 legal flag to be-fr notes
    be_fr = JurisdictionConfig.objects.filter(code="be-fr").first()
    if be_fr:
        be_fr.notes = be_fr.notes + _ARTICLE_913_BE_FR
        be_fr.save()

    # Seed Senegal (sn) — features_active=True, removed from EU AML high-risk June 2025
    JurisdictionConfig.objects.create(
        code="sn",
        name="Sénégal",
        legal_system="napoleonic_french",
        partner_role_label="notaire",
        partner_role_label_en="notaire",
        active=False,
        features_active=True,
        currency="XOF",
        recovery_fee_rate="0.0150",
        recovery_fee_floor="300.00",
        recovery_fee_cap="5000.00",
        competitor_context="",
        notes=(
            "Civil law notaire system derived from French law. "
            "French legal working language. Large Franco-Senegalese "
            "diaspora — cross-border estates France↔Senegal are "
            "common in founding user base. "
            "Removed from EU AML high-risk list June 2025 "
            "(EU added Ivory Coast, removed Senegal simultaneously). "
            "features_active=True: Senegalese asset detection "
            "available for French users with Senegalese property "
            "or bank accounts. "
            "All property transfers in Senegal require notarial deed "
            "and land registry registration. French acte de notoriété "
            "recognised under 1971 France-Senegal judicial cooperation "
            "convention. "
            "active=False: not a launched market. No Senegalese "
            "notaires onboarded. Phase 2 Francophone Africa expansion."
        ),
    )

    # Seed Ivory Coast (ci) — features_active=False, EU AML high-risk June 2025
    # DO NOT set features_active=True without legal sign-off.
    JurisdictionConfig.objects.create(
        code="ci",
        name="Côte d'Ivoire",
        legal_system="napoleonic_french",
        partner_role_label="notaire",
        partner_role_label_en="notaire",
        active=False,
        features_active=False,
        currency="XOF",
        recovery_fee_rate="0.0150",
        recovery_fee_floor="300.00",
        recovery_fee_cap="5000.00",
        competitor_context="",
        notes=(
            "Civil law notaire system derived from French law. "
            "French legal working language. "
            "EU AML high-risk jurisdiction as of June 2025 — "
            "EU added Ivory Coast to AML high-risk list the same "
            "month it removed Senegal. "
            "features_active MUST remain False until: "
            "(1) EU removes Ivory Coast from AML high-risk list, "
            "AND (2) internal AML compliance review complete. "
            "Do not activate without legal counsel sign-off. "
            "active=False: not a launched market."
        ),
    )


def reverse_features_active(apps, schema_editor):
    JurisdictionConfig = apps.get_model("core", "JurisdictionConfig")

    # Reset features_active to False on all rows
    JurisdictionConfig.objects.all().update(features_active=False)

    # Remove Article 913 appends from lu and be-fr notes
    lu = JurisdictionConfig.objects.filter(code="lu").first()
    if lu and _ARTICLE_913_LU in lu.notes:
        lu.notes = lu.notes.replace(_ARTICLE_913_LU, "")
        lu.save()

    be_fr = JurisdictionConfig.objects.filter(code="be-fr").first()
    if be_fr and _ARTICLE_913_BE_FR in be_fr.notes:
        be_fr.notes = be_fr.notes.replace(_ARTICLE_913_BE_FR, "")
        be_fr.save()

    # Delete sn and ci
    JurisdictionConfig.objects.filter(code__in=["sn", "ci"]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0017_session22_jurisdiction_refactor"),
    ]

    operations = [
        # 1. Add features_active to JurisdictionConfig
        migrations.AddField(
            model_name="jurisdictionconfig",
            name="features_active",
            field=models.BooleanField(
                default=False,
                help_text=(
                    "True when jurisdiction-specific features are "
                    "available for use within other active "
                    "jurisdictions — asset detection, document "
                    "checklist variations, recovery fee framing, "
                    "Concierge upsell — without this jurisdiction "
                    "being a full launched market (active). "
                    "Independent of active. "
                    "Always treated as True for 'fr'. "
                    "Example: lu features_active=True enables "
                    "Luxembourg asset detection for French users "
                    "with Luxembourg property, without Luxembourg "
                    "being a launched market."
                ),
            ),
        ),
        # 2. Add asset_jurisdictions to Vault.
        # JSONField used (not ArrayField) for SQLite test-runner compatibility —
        # see models.py comment on this field. Semantically identical for our use case.
        migrations.AddField(
            model_name="vault",
            name="asset_jurisdictions",
            field=models.JSONField(
                blank=True,
                default=list,
                help_text=(
                    "Jurisdiction codes where this estate has assets, "
                    "beyond the notaire's primary jurisdiction. "
                    "Each code must pass is_jurisdiction_feature_active(). "
                    "Example: ['lu', 'sn'] for a Franco-Luxembourg-Senegal "
                    "estate. Used to gate document checklist variations, "
                    "recovery fee framing, and Concierge upsell. "
                    "Does NOT affect routing — routing always follows "
                    "the notaire's jurisdiction. "
                    "A French notaire handling a Luxembourg estate "
                    "resolves to 'fr' for routing but has 'lu' here."
                ),
            ),
        ),
        # 3. Data migration: set features_active, seed sn/ci, update notes
        migrations.RunPython(
            apply_features_active,
            reverse_code=reverse_features_active,
        ),
    ]
