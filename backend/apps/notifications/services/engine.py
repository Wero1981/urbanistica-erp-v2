from django.db import transaction
from django.utils import timezone

from apps.companies.models import Company
from ..models import Notification, NotificationRule, NotificationRuleCompany
from ..rules import companies, properties, security


def effective_rules(company):
    rules = NotificationRule.objects.exclude(code__startswith="MANUAL_")
    if company is None:
        return {r.code: r for r in rules.select_for_update().filter(module="security", is_active=True)}
    overrides = {item.rule_id: item for item in NotificationRuleCompany.objects.filter(company=company)}
    result = {}
    for rule in rules.exclude(module="security"):
        if rule.pk in overrides:
            item = overrides[rule.pk]
            item.rule = rule
            rule = item.effective_rule()
        if rule.is_active:
            result[rule.code] = rule
    return result


@transaction.atomic
def refresh(company_id=None):
    """Serializa los cálculos por empresa. El ámbito sin empresa es exclusivamente de seguridad."""
    company = None
    if company_id is not None:
        company = Company.objects.select_for_update().filter(pk=company_id).first()
        if not company:
            return
    rules = effective_rules(company)
    now = timezone.now()
    today = timezone.localdate(now)
    active = {n.event_key: n for n in Notification.objects.select_for_update().filter(
        company=company, resolved_at=None, manual=False
    )}

    def emit(code, obj, text, due=None, expired=False, identifier=None):
        rule = rules.get(code)
        if not rule:
            return
        priority = rule.priority
        if due:
            days = (due - today).days
            if days < 0 or expired:
                expired = True
                priority = "critical"
                text += " · Vigencia finalizada"
            else:
                for level in ("critical", "warning", "info"):
                    limit = getattr(rule, level + "_days")
                    if limit is not None and days <= limit:
                        priority = level
                        break
                else:
                    return
                text += f" · Vence el {due:%d/%m/%Y}"
        object_id = identifier or str(obj.pk)
        key = f"{company_id or 0}:{code}:{object_id}"
        values = dict(title=rule.name, message=text, priority=priority, due_date=due)
        current = active.pop(key, None)
        if not current:
            Notification.objects.create(company=company, rule=rule, event_key=key,
                                        object_id=object_id, model_name=obj._meta.label_lower, **values)
        elif any(getattr(current, field) != value for field, value in values.items()):
            if current.priority != priority or current.due_date != due or (expired and current.message != text):
                current.reads.update(read_at=None, snoozed_until=None)
            for field, value in values.items():
                setattr(current, field, value)
            current.save()

    if company is None:
        security.evaluate(rules, emit, now)
    elif company.is_active:
        companies.evaluate(company, emit, now)
        properties.evaluate(company, emit)
    if active:
        Notification.objects.filter(pk__in=[n.pk for n in active.values()]).update(
            resolved_at=now, updated_at=now, event_key=None
        )


def refresh_all():
    refresh()
    for pk in Company.objects.values_list("pk", flat=True).iterator():
        refresh(pk)
