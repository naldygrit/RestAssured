"""
core/models.py — Session 1 foundation model.

Full vault schema (Vault, VaultOwnership, Document, Beneficiary,
ConditionalPermission, ShareEscrow, AuditLog, etc.) built in Session 5.
"""

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import models


class UserProfile(models.Model):
    """
    Extends Django's built-in User with a role for API permission checks.

    Session 1 delivers the Role enum and the UserProfile model.
    Session 6 wires JWT claims to carry role + email.

    Role logic (enforced at API layer in permissions.py):
      FAMILY_USER — vault owner, primary self-service user
      NOTAIRE     — partner notaire, accesses /dossiers dashboard
      HEIR        — post-mortem access only; account provisioned via ERC-4337
                    passkey in Session 16 (never registers normally)
      ADMIN_STAFF — RestAssured operations staff; Django admin access
    """

    class Role(models.TextChoices):
        FAMILY_USER = "family_user", "Family User"
        NOTAIRE = "notaire", "Notaire"
        HEIR = "heir", "Heir"
        ADMIN_STAFF = "admin_staff", "Admin Staff"

    user = models.OneToOneField(
        get_user_model(),
        on_delete=models.CASCADE,
        related_name="profile",
    )
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        help_text="Determines API permissions and UI routing.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.user.email} ({self.role})"

    def clean(self) -> None:
        """Heirs are provisioned post-mortem only (Session 16). Block direct creation."""
        if self.role == self.Role.HEIR:
            raise ValidationError(
                "Heir profiles are provisioned automatically at post-mortem reveal. "
                "Do not create them manually."
            )

    class Meta:
        verbose_name = "User Profile"
        verbose_name_plural = "User Profiles"
