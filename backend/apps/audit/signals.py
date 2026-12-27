"""Observa exclusivamente los modelos registrados y las peticiones de escritura."""

from django.apps import apps
from django.db.models.signals import m2m_changed, post_delete, post_save, pre_save

from .models import AuditLog
from .services.audit import _AUDITED_FIELDS
from .services.changes import current_request, record_saved, write_change


def remember_previous(sender, instance, raw, using, **kwargs):
    if raw or current_request() is None or instance.pk is None or instance._state.adding:
        return
    instance._audit_previous = sender.objects.using(using).select_for_update().filter(pk=instance.pk).first()


def log_save(sender, instance, created, raw, update_fields, **kwargs):
    if not raw and current_request() is not None:
        previous = instance.__dict__.pop("_audit_previous", None)
        record_saved(instance, created, previous, update_fields)


def log_delete(sender, instance, **kwargs):
    write_change(instance, AuditLog.Action.DELETE)


def log_properties(sender, instance, action, reverse, pk_set, **kwargs):
    if reverse or current_request() is None:
        return
    if action.startswith("pre_"):
        instance._audit_properties = sorted(instance.properties.values_list("pk", flat=True))
    elif action.startswith("post_"):
        previous = instance.__dict__.pop("_audit_properties", None)
        if previous is not None and previous != sorted(instance.properties.values_list("pk", flat=True)):
            write_change(instance, AuditLog.Action.UPDATE, before={"properties": previous}, fields=["properties"])


def connect_signals():
    for label in _AUDITED_FIELDS:
        model = apps.get_model(label)
        pre_save.connect(remember_previous, sender=model)
        post_save.connect(log_save, sender=model)
    for label in ("properties.propertypayment", "properties.vehiclepayment", "properties.propertydocument"):
        post_delete.connect(log_delete, sender=apps.get_model(label))
    business = apps.get_model("businesses.Business")
    m2m_changed.connect(log_properties, sender=business.properties.through)
