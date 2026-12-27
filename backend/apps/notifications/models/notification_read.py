from django.conf import settings
from django.db import models


class NotificationRead(models.Model):
    notification = models.ForeignKey("notifications.Notification", on_delete=models.PROTECT, related_name="reads")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    read_at = models.DateTimeField(null=True, blank=True)
    snoozed_until = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "notification_reads"
        constraints = [
            models.UniqueConstraint(fields=["notification", "user"], name="unique_notification_user")
        ]
