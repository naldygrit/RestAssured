"""
Session 22 — Jurisdiction-gated refactor.

1. Creates JurisdictionConfig table.
2. Adds jurisdiction field (default="fr") to Vault, NotairePartner,
   RecoveryCase, ClientInvite, AuditAnchor.
3. Seeds JurisdictionConfig with France (active) + 8 inactive jurisdictions.

All existing rows default to jurisdiction="fr" — no data loss, no behaviour change.
Reversible: reverse removes the jurisdiction fields and drops JurisdictionConfig.
"""

from decimal import Decimal

from django.db import migrations, models


def seed_jurisdictions(apps, schema_editor):
    JurisdictionConfig = apps.get_model("core", "JurisdictionConfig")

    jurisdictions = [
        {
            "code": "fr",
            "name": "France",
            "legal_system": "napoleonic_french",
            "partner_role_label": "notaire",
            "partner_role_label_en": "notaire",
            "active": True,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "EUR",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": "",
            "notes": (
                "CSN label required before notaire channel launch. "
                "Plénitude payment structure pending avocat clearance. "
                "Recovery fee TVA classification pending."
            ),
        },
        {
            "code": "lu",
            "name": "Luxembourg",
            "legal_system": "napoleonic_french",
            "partner_role_label": "notaire",
            "partner_role_label_en": "notaire",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "EUR",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": "",
            "notes": (
                "36 notaires total. High-wealth estates — recovery fee hits cap frequently. "
                "French product as-is. Chambre des Notaires du Grand-Duché is the entry point. "
                "Phase 2."
            ),
        },
        {
            "code": "be-fr",
            "name": "Belgium (Wallonie/Bruxelles)",
            "legal_system": "napoleonic_french",
            "partner_role_label": "notaire",
            "partner_role_label_en": "notaire",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "EUR",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": (
                "Izimi — free digital vault built by Fednot (Royal Federation of Belgian Notaries). "
                "250,000+ users. No Shamir 2-of-3. No recovery asset service. "
                "Differentiate on cryptographic guarantee and cross-border estate recovery."
            ),
            "notes": (
                "1,788 notaires, 1,095 offices. GDPR applies. "
                "Belgian succession law templates needed (minor forced heirship differences from French law). "
                "Fednot engagement required. Phase 2."
            ),
        },
        {
            "code": "be-nl",
            "name": "Belgium (Flandre)",
            "legal_system": "napoleonic_french",
            "partner_role_label": "notaris",
            "partner_role_label_en": "notary",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "EUR",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": "Izimi — same as be-fr.",
            "notes": (
                "Dutch language product required. Enter after be-fr proves the model. Phase 2."
            ),
        },
        {
            "code": "ca-qc",
            "name": "Québec",
            "legal_system": "napoleonic_french",
            "partner_role_label": "notaire",
            "partner_role_label_en": "notaire",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "CAD",
            "vault_price_solo": Decimal("265.00"),
            "vault_price_a_deux": Decimal("445.00"),
            "vault_price_proche": Decimal("520.00"),
            "plenitude_price": Decimal("148.00"),
            "maintenance_price": Decimal("103.00"),
            "concierge_price": Decimal("221.00"),
            "competitor_context": "",
            "notes": (
                "~3,500 notaires. Chambre des notaires du Québec (CNQ) is the regulatory body — "
                "structurally identical to CSN. PIPEDA applies (not GDPR). "
                "CAD pricing is EUR converted at ~1.48 — update at activation. "
                "French product as-is. CNQ partnership using CSN label as reference. Phase 2."
            ),
        },
        {
            "code": "es",
            "name": "España",
            "legal_system": "napoleonic_spanish",
            "partner_role_label": "notario",
            "partner_role_label_en": "notary",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "EUR",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": "",
            "notes": (
                "~3,000 notarios. Law 11/2023 digitising notarial procedures. "
                "Consejo General del Notariado (CGN) is entry point. "
                "Spanish language product + legal act template redesign required "
                "(legítima differs from réserve héréditaire). "
                "Regional succession law complexity: Catalonia, Basque Country, Galicia have own rules. "
                "Phase 3 option A."
            ),
        },
        {
            "code": "sg",
            "name": "Singapore",
            "legal_system": "common_law_pitched",
            "partner_role_label": "solicitor",
            "partner_role_label_en": "solicitor",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "SGD",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": "",
            "notes": (
                "Common law — no civil law notaire. Government pitch model: "
                "propose Digital Succession Accreditation to Law Society of Singapore + Ministry of Law. "
                "Requires France + Quebec evidence base before approach. "
                "5,000 advocates and solicitors. Phase 3 option B."
            ),
        },
        {
            "code": "ae-difc",
            "name": "UAE (DIFC)",
            "legal_system": "common_law_pitched",
            "partner_role_label": "solicitor",
            "partner_role_label_en": "solicitor",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "USD",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": "",
            "notes": (
                "DIFC Digital Assets Law 2024 in force — most advanced digital asset legal framework "
                "in common law world. DIFC Authority moves fast. "
                "Cross-border estate angle: UHNW residents with French/Spanish civil law assets. "
                "Phase 3 option B."
            ),
        },
        {
            "code": "gb",
            "name": "United Kingdom",
            "legal_system": "common_law_pitched",
            "partner_role_label": "solicitor",
            "partner_role_label_en": "solicitor",
            "active": False,
            "recovery_fee_rate": Decimal("0.0150"),
            "recovery_fee_floor": Decimal("300.00"),
            "recovery_fee_cap": Decimal("5000.00"),
            "currency": "GBP",
            "vault_price_solo": Decimal("179.00"),
            "vault_price_a_deux": Decimal("299.00"),
            "vault_price_proche": Decimal("349.00"),
            "plenitude_price": Decimal("100.00"),
            "maintenance_price": Decimal("69.00"),
            "concierge_price": Decimal("149.00"),
            "competitor_context": "",
            "notes": (
                "Property (Digital Assets etc) Act 2025 in force. "
                "SRA specialist accreditation pathway. "
                "Requires Singapore success as proof before SRA engagement. "
                "Farewill partnership opportunity for distribution. Phase 3 option B."
            ),
        },
    ]

    for data in jurisdictions:
        JurisdictionConfig.objects.create(**data)


def reverse_seed_jurisdictions(apps, schema_editor):
    JurisdictionConfig = apps.get_model("core", "JurisdictionConfig")
    JurisdictionConfig.objects.all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0016_session21_l2_audit_anchor"),
    ]

    operations = [
        # 1. Create JurisdictionConfig table
        migrations.CreateModel(
            name="JurisdictionConfig",
            fields=[
                (
                    "code",
                    models.CharField(
                        max_length=10,
                        primary_key=True,
                        serialize=False,
                        help_text="ISO 3166 jurisdiction code (e.g. 'fr', 'be-fr', 'lu', 'ca-qc', 'sg').",
                    ),
                ),
                ("name", models.CharField(max_length=100)),
                (
                    "legal_system",
                    models.CharField(
                        max_length=30,
                        choices=[
                            ("napoleonic_french", "Napoleonic / French civil law"),
                            ("napoleonic_spanish", "Napoleonic / Spanish civil law"),
                            ("germanic_civil", "Germanic civil law"),
                            ("common_law_pitched", "Common law (government pitch model)"),
                            ("mixed_civil_islamic", "Mixed civil / Islamic law"),
                        ],
                    ),
                ),
                ("partner_role_label", models.CharField(max_length=50)),
                ("partner_role_label_en", models.CharField(max_length=50)),
                ("active", models.BooleanField(default=False)),
                (
                    "recovery_fee_rate",
                    models.DecimalField(
                        decimal_places=4,
                        default="0.0150",
                        max_digits=5,
                    ),
                ),
                (
                    "recovery_fee_floor",
                    models.DecimalField(
                        decimal_places=2,
                        default="300.00",
                        max_digits=10,
                    ),
                ),
                (
                    "recovery_fee_cap",
                    models.DecimalField(
                        decimal_places=2,
                        default="5000.00",
                        max_digits=10,
                    ),
                ),
                ("currency", models.CharField(default="EUR", max_length=3)),
                (
                    "vault_price_solo",
                    models.DecimalField(
                        decimal_places=2,
                        default="179.00",
                        max_digits=10,
                    ),
                ),
                (
                    "vault_price_a_deux",
                    models.DecimalField(
                        decimal_places=2,
                        default="299.00",
                        max_digits=10,
                    ),
                ),
                (
                    "vault_price_proche",
                    models.DecimalField(
                        decimal_places=2,
                        default="349.00",
                        max_digits=10,
                    ),
                ),
                (
                    "plenitude_price",
                    models.DecimalField(
                        decimal_places=2,
                        default="100.00",
                        max_digits=10,
                    ),
                ),
                (
                    "maintenance_price",
                    models.DecimalField(
                        decimal_places=2,
                        default="69.00",
                        max_digits=10,
                    ),
                ),
                (
                    "concierge_price",
                    models.DecimalField(
                        decimal_places=2,
                        default="149.00",
                        max_digits=10,
                    ),
                ),
                ("competitor_context", models.TextField(blank=True, default="")),
                ("notes", models.TextField(blank=True, default="")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "verbose_name": "Jurisdiction Config",
                "verbose_name_plural": "Jurisdiction Configs",
                "ordering": ["code"],
            },
        ),
        # 2. Seed jurisdiction data
        migrations.RunPython(
            seed_jurisdictions,
            reverse_code=reverse_seed_jurisdictions,
        ),
        # 3. Add jurisdiction field to Vault
        migrations.AddField(
            model_name="vault",
            name="jurisdiction",
            field=models.CharField(
                db_index=True,
                default="fr",
                help_text="ISO 3166 jurisdiction code. Matches JurisdictionConfig.code.",
                max_length=10,
            ),
        ),
        # 4. Add jurisdiction field to NotairePartner
        migrations.AddField(
            model_name="notairepartner",
            name="jurisdiction",
            field=models.CharField(
                db_index=True,
                default="fr",
                help_text="ISO 3166 jurisdiction code. Matches JurisdictionConfig.code.",
                max_length=10,
            ),
        ),
        # 5. Add jurisdiction field to RecoveryCase
        migrations.AddField(
            model_name="recoverycase",
            name="jurisdiction",
            field=models.CharField(
                default="fr",
                help_text="Denormalised from vault.jurisdiction at creation. ISO 3166 code.",
                max_length=10,
            ),
        ),
        # 6. Add jurisdiction field to ClientInvite
        migrations.AddField(
            model_name="clientinvite",
            name="jurisdiction",
            field=models.CharField(
                default="fr",
                help_text="ISO 3166 jurisdiction code. Matches JurisdictionConfig.code.",
                max_length=10,
            ),
        ),
        # 7. Add jurisdiction field to AuditAnchor
        migrations.AddField(
            model_name="auditanchor",
            name="jurisdiction",
            field=models.CharField(
                default="fr",
                help_text="ISO 3166 jurisdiction code for the batch being anchored.",
                max_length=10,
            ),
        ),
    ]
