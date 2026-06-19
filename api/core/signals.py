from django.db.models.signals import post_save
from django.dispatch import receiver


@receiver(post_save, sender="core.AuditLog")
def on_audit_log_created(sender, instance, created, **kwargs):
    """
    Emit a per-event Solana memo on every new AuditLog entry.

    Only fires on creation (created=True). Update is impossible for AuditLog
    (append-only save() guard) but guarded here defensively.

    Import is deferred to avoid circular imports. Emission failure never
    raises — see emit_solana_event() docstring.
    """
    if not created:
        return
    from core.services.solana_events import emit_solana_event

    emit_solana_event(instance)
