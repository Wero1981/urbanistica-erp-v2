from django.db import models

from .notification_rule import NotificationRule


class Notification(models.Model):
    """Un episodio por condición. Al resolverse libera la clave para futuras incidencias."""

    rule = models.ForeignKey(NotificationRule, on_delete=models.PROTECT, related_name="notifications")
    company = models.ForeignKey("companies.Company", null=True, blank=True, on_delete=models.PROTECT)
    event_key = models.CharField(max_length=190, unique=True, null=True, blank=True)
    title = models.CharField(max_length=150)
    message = models.CharField(max_length=500)
    priority = models.CharField(max_length=20, choices=NotificationRule.Priority.choices)
    model_name = models.CharField(max_length=100)
    object_id = models.CharField(max_length=100)
    due_date = models.DateField(null=True, blank=True)
    manual = models.BooleanField(default=False)
    available_on = models.DateField(null=True, blank=True, db_index=True)
    repeat = models.CharField(max_length=10, default="once", choices=[
        ("once", "Una vez"), ("monthly", "Mensual"), ("yearly", "Anual")
    ])
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "notifications"
        ordering = ["-created_at", "-pk"]
        indexes = [models.Index(fields=["company", "resolved_at", "priority"])]
        constraints = [
            models.CheckConstraint(
                condition=(models.Q(event_key__isnull=True, resolved_at__isnull=False) |
                           models.Q(event_key__isnull=False, resolved_at__isnull=True)),
                name="notification_active_key",
            )
        ]
