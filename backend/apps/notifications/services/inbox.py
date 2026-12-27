from calendar import monthrange
from datetime import timedelta

from django.db.models import Case, F, OuterRef, Subquery, Q, Value, When
from django.db.models.functions import Coalesce, NullIf
from django.utils import timezone

from apps.accounts.models import Role
from apps.accounts.permissions import module_levels
from apps.companies.services.company_context import get_active_company
from ..models import Notification, NotificationRule, NotificationRead, NotificationRuleCompany


def inbox(request, history=False, scheduled=False):
    role = request.user.role
    admin = role.code == Role.ADMINISTRADOR
    company = get_active_company(request) if "X-Company-ID" in request.headers else None
    global_view = request.query_params.get("scope") == "all" and not company
    scope = Q(pk__in=[])
    if company or global_view:
        access = module_levels(role)
        modules = []
        if access["datos"] in ("read", "write"):
            modules.extend(["companies", "partners", "representatives", "documents"])
        if access["propiedades"] in ("read", "write"):
            modules.extend(["properties", "vehicles"])
        recipients = Q(recipient_roles=role)
        if admin:
            recipients |= Q(recipient_roles__isnull=True)
        rules = NotificationRule.objects.filter(recipients, module__in=modules)
        scope = Q(company__is_active=True, rule__in=rules)
        if company:
            scope &= Q(company=company)
    if admin:
        scope |= Q(company=None, rule__module="security")
    rows = Notification.objects.filter(scope, resolved_at__isnull=not history).select_related("rule", "company")
    if not history:
        today = timezone.localdate()
        if scheduled:
            rows = rows.filter(manual=True, available_on__gt=today) if admin else rows.none()
        else:
            rows = rows.filter(Q(available_on=None) | Q(available_on__lte=today))
    reading = NotificationRead.objects.filter(notification_id=OuterRef("pk"), user=request.user)
    rows = rows.annotate(
        read_at=Subquery(reading.values("read_at")[:1]),
        snoozed_until=Subquery(reading.values("snoozed_until")[:1]),
    )
    if history:
        return rows.order_by("-resolved_at", "-pk")
    now = timezone.now()
    if company or global_view:
        setting = NotificationRuleCompany.objects.filter(rule_id=OuterRef("rule_id"), company_id=OuterRef("company_id"))
        rows = rows.annotate(
            frequency=Coalesce(NullIf(Subquery(setting.values("frequency")[:1]), Value("")), F("rule__frequency")),
        )
    else:
        rows = rows.annotate(frequency=F("rule__frequency"))
    month = now.month - 1 or 12
    year = now.year - int(now.month == 1)
    previous = now.replace(year=year, month=month, day=min(now.day, monthrange(year, month)[1]))
    return rows.annotate(
        is_unread=Case(
            When(snoozed_until__gt=now, then=False),
            When(read_at=None, then=True),
            When(frequency="daily", read_at__lte=now - timedelta(days=1), then=True),
            When(frequency="weekly", read_at__lte=now - timedelta(days=7), then=True),
            When(frequency="monthly", read_at__lte=previous, then=True),
            default=False,
        ),
        rank=Case(When(priority="critical", then=0), When(priority="warning", then=1), default=2),
    ).order_by("-is_unread", "rank", "-created_at", "-pk")
