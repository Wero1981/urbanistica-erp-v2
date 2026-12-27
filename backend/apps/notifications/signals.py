from functools import partial

from django.apps import apps
from django.db import transaction
from django.db.models.signals import post_delete, post_save

from .services.engine import refresh


def schedule(sender, instance, raw=False, **kwargs):
    if raw:
        return
    label = sender._meta.label_lower
    if label == "audit.auditlog":
        if instance.action not in ("login_failed", "access_denied", "permission_change"):
            return
        company_id = None
    elif label == "accounts.sessionaccess":
        if not instance.preventive:
            return
        company_id = None
    elif label == "companies.company":
        company_id = instance.pk
    elif label in ("properties.property", "properties.vehicle"):
        company_id = instance.asset.company_id
    elif label in ("properties.propertydocument", "properties.propertypayment"):
        company_id = instance.property.asset.company_id
    else:
        company_id = instance.company_id
    transaction.on_commit(partial(refresh, company_id), robust=True)


def connect_signals():
    for label in (
        "companies.Company", "companies.CompanyAddress", "companies.CompanyBankAccount",
        "companies.CompanyPartner", "companies.CompanyRepresentative", "companies.CompanyDocument",
        "properties.Asset", "properties.Property", "properties.Vehicle",
        "properties.PropertyPayment", "properties.PropertyDocument", "audit.AuditLog", "accounts.SessionAccess",
    ):
        model = apps.get_model(label)
        post_save.connect(schedule, sender=model)
        if label in ("properties.PropertyPayment", "properties.PropertyDocument"):
            post_delete.connect(schedule, sender=model)
