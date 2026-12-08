from decimal import Decimal
from django.core.validators import MinValueValidator
from django.db import models


class FinancialCategory(models.Model):
    class Kind(models.TextChoices):
        INCOME = "income", "Ingreso"
        EXPENSE = "expense", "Gasto"
    company = models.ForeignKey("companies.Company", on_delete=models.PROTECT, related_name="financial_categories")
    name = models.CharField(max_length=120)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    is_active = models.BooleanField(default=True)
    class Meta:
        constraints = [models.UniqueConstraint(fields=["company", "name", "kind"], name="business_unique_financial_category")]


class FinancialMovement(models.Model):
    class PaymentMethod(models.TextChoices):
        CASH = "cash", "Efectivo"
        TRANSFER = "transfer", "Transferencia"
        CARD = "card", "Tarjeta"
        CHECK = "check", "Cheque"
        OTHER = "other", "Otro"
    class Status(models.TextChoices):
        POSTED = "posted", "Registrado"
        CANCELLED = "cancelled", "Cancelado"
    business = models.ForeignKey("businesses.Business", on_delete=models.PROTECT, related_name="movements")
    category = models.ForeignKey(FinancialCategory, on_delete=models.PROTECT, related_name="movements")
    property = models.ForeignKey("properties.Property", on_delete=models.PROTECT, null=True, blank=True, related_name="financial_movements")
    date = models.DateField()
    amount = models.DecimalField(max_digits=16, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    description = models.TextField(blank=True)
    reference = models.CharField(max_length=200, blank=True)
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.POSTED)
    recurring = models.BooleanField(default=False)
    receipt = models.FileField(upload_to="businesses/movements/", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    class Meta:
        ordering = ["-date", "-id"]
        constraints = [models.CheckConstraint(condition=models.Q(amount__gt=0), name="business_movement_positive")]


class FinancialPeriodClose(models.Model):
    business = models.ForeignKey("businesses.Business", on_delete=models.PROTECT, related_name="period_closes")
    period_start = models.DateField()
    period_end = models.DateField()
    closed_at = models.DateTimeField(auto_now_add=True)
    closed_by = models.ForeignKey("accounts.User", on_delete=models.PROTECT)
    class Meta:
        constraints = [models.UniqueConstraint(fields=["business", "period_start", "period_end"], name="business_unique_period_close")]
