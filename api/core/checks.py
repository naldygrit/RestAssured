"""
Deploy-time system checks (surface in ``manage.py check --deploy``).

The shard-custody check warns when a production configuration (DEBUG=False) has
no OVHcloud KMS configured. At runtime ``shard_custody.get_backend()`` already
*raises* in that state (fail-closed); this check surfaces the same
misconfiguration in deploy tooling BEFORE the first key ceremony 500s.
"""

from django.conf import settings
from django.core.checks import Warning, register


@register(deploy=True)
def okms_configured_in_production(app_configs, **kwargs):
    from core.services import shard_custody

    if settings.DEBUG or shard_custody.okms_configured():
        return []
    return [
        Warning(
            "Shard custody has no OVHcloud KMS configured (OKMS_* unset) while "
            "DEBUG=False. Shard writes are refused at runtime under this config, so "
            "key ceremonies will fail until OKMS is provisioned.",
            hint="Set OKMS_BASE_URL, OKMS_ID, OKMS_KEY_ID, OKMS_CLIENT_CERT_FILE, "
            "and OKMS_CLIENT_KEY_FILE.",
            id="core.W_okms_unset",
        )
    ]
