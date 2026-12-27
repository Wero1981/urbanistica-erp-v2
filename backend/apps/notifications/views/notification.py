from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.cache import patch_cache_control
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import HasGlobalRole
from ..models import NotificationRead, NotificationRule
from ..serializers.notification import NotificationSerializer, SnoozeSerializer
from ..services.inbox import inbox


class InboxView(APIView):
    permission_classes = [HasGlobalRole]

    def finalize_response(self, *args, **kwargs):
        response = super().finalize_response(*args, **kwargs)
        patch_cache_control(response, private=True, no_store=True)
        return response


class NotificationList(InboxView):
    history = False

    def get(self, request):
        rows = inbox(request, self.history, scheduled=request.query_params.get("scheduled") == "true")
        for field, choices in (("priority", NotificationRule.Priority.values), ("module", NotificationRule.Module.values)):
            value = request.query_params.get(field)
            if value:
                if value not in choices:
                    raise ValidationError({field: "Filtro no válido."})
                rows = rows.filter(**{field if field == "priority" else "rule__module": value})
        if not self.history:
            if request.query_params.get("snoozed") == "true":
                rows = rows.filter(snoozed_until__gt=timezone.now())
            else:
                rows = rows.filter(Q(snoozed_until=None) | Q(snoozed_until__lte=timezone.now()))
            if request.query_params.get("unread") == "true":
                rows = rows.filter(is_unread=True)
            ids = request.data.get("ids")
            if ids is not None:
                if not isinstance(ids, list) or len(ids) > 500 or any(type(i) is not int or not 0 < i < 2**63 for i in ids):
                    raise ValidationError("Identificadores no válidos.")
                rows = rows.filter(pk__in=ids)
        paginator = PageNumberPagination()
        paginator.page_size = 100 if request.query_params.get("scope") == "all" else 20
        page = paginator.paginate_queryset(rows, request)
        return paginator.get_paginated_response(NotificationSerializer(page, many=True).data)


class Summary(InboxView):
    def get(self, request):
        rows = inbox(request).filter(Q(snoozed_until=None) | Q(snoozed_until__lte=timezone.now()))
        counts = {level: Count("pk", filter=Q(priority=level, is_unread=True)) for level in NotificationRule.Priority.values}
        return Response(rows.aggregate(total=Count("pk"), unread=Count("pk", filter=Q(is_unread=True)), **counts))


class Read(InboxView):
    @transaction.atomic
    def post(self, request, pk=None):
        rows = inbox(request)
        if pk is not None:
            rows = [get_object_or_404(rows, pk=pk)]
        else:
            rows = rows.filter(is_unread=True)
            ids = request.data.get("ids")
            if ids is not None:
                if not isinstance(ids, list) or len(ids) > 500 or any(type(i) is not int or not 0 < i < 2**63 for i in ids):
                    raise ValidationError("Identificadores no válidos.")
                rows = rows.filter(pk__in=ids)
        now = timezone.now()
        for item in rows:
            NotificationRead.objects.update_or_create(notification=item, user=request.user,
                                                       defaults={"read_at": now, "snoozed_until": None})
        return Response(status=204)


class Snooze(InboxView):
    def post(self, request, pk):
        item = get_object_or_404(inbox(request), pk=pk)
        if item.rule.is_protected:
            raise ValidationError("No se permite posponer alertas protegidas.")
        serializer = SnoozeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        until = timezone.now() + timedelta(days=serializer.validated_data["days"])
        NotificationRead.objects.update_or_create(notification=item, user=request.user,
                                                   defaults={"read_at": None, "snoozed_until": until})
        return Response({"snoozed_until": until})
