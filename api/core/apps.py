from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "core"

    def ready(self) -> None:
        from core.flags import _bootstrap_provider
        _bootstrap_provider()
        import core.signals  # noqa: F401
        import core.checks  # noqa: F401 — registers deploy-time system checks
