"""Negocios independientes del patrimonio y sus movimientos históricos."""
from uuid import uuid4
from django.db import models
from apps.companies.services.documents import CompanyDocumentStorage


def business_document_path(instance, filename):
    business = instance.business if isinstance(instance, Participation) else instance.allocation.distribution.business
    return f"companies/{business.company_id}/businesses/{business.pk}/{uuid4().hex}/{filename}"


class Business(models.Model):
    class Activity(models.TextChoices):
        HOTEL = "hotel", "Hotel"
        PARKING = "parking", "Estacionamiento"
        SCHOOL = "school", "Escuela"
        PHARMACY = "pharmacy", "Farmacia"

    company = models.ForeignKey("companies.Company", on_delete=models.PROTECT)
    name = models.CharField(max_length=200)
    activity = models.CharField(max_length=20, choices=Activity.choices)
    properties = models.ManyToManyField("properties.Property", blank=True, related_name="businesses")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]


class Participation(models.Model):
    business = models.ForeignKey(Business, on_delete=models.PROTECT, related_name="participations")
    partner = models.ForeignKey("companies.CompanyPartner", on_delete=models.PROTECT, related_name="business_participations")
    percentage = models.DecimalField(max_digits=5, decimal_places=2)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    agreement = models.FileField(upload_to=business_document_path, storage=CompanyDocumentStorage(), blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-start_date", "id"]
        constraints = [
            models.CheckConstraint(condition=models.Q(percentage__gt=0, percentage__lte=100), name="business_valid_percentage"),
            models.CheckConstraint(condition=models.Q(end_date__isnull=True) | models.Q(end_date__gte=models.F("start_date")), name="business_valid_validity"),
        ]


class Distribution(models.Model):
    business = models.ForeignKey(Business, on_delete=models.PROTECT, related_name="distributions")
    period_start = models.DateField()
    period_end = models.DateField()
    total = models.DecimalField(max_digits=16, decimal_places=2)
    request_id = models.UUIDField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-period_end", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["business", "request_id"], name="business_distribution_request"),
            models.CheckConstraint(condition=models.Q(total__gt=0), name="business_distribution_positive"),
            models.CheckConstraint(condition=models.Q(period_end__gte=models.F("period_start")), name="business_distribution_period"),
        ]


class Allocation(models.Model):
    distribution = models.ForeignKey(Distribution, on_delete=models.PROTECT, related_name="allocations")
    participation = models.ForeignKey(Participation, on_delete=models.PROTECT)
    partner = models.ForeignKey("companies.CompanyPartner", on_delete=models.PROTECT)
    partner_name = models.CharField(max_length=260)
    percentage = models.DecimalField(max_digits=5, decimal_places=2)
    amount = models.DecimalField(max_digits=16, decimal_places=2)

    class Meta:
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["distribution", "partner"], name="business_unique_allocation")]


class Payment(models.Model):
    allocation = models.ForeignKey(Allocation, on_delete=models.PROTECT, related_name="payments")
    date = models.DateField()
    amount = models.DecimalField(max_digits=16, decimal_places=2)
    reference = models.CharField(max_length=200, blank=True)
    receipt = models.FileField(upload_to=business_document_path, storage=CompanyDocumentStorage(), blank=True)
    request_id = models.UUIDField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "id"]
        constraints = [
            models.UniqueConstraint(fields=["allocation", "request_id"], name="business_payment_request"),
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="business_payment_positive"),
        ]
