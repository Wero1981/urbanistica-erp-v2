from types import SimpleNamespace

from apps.businesses.models import Business
from apps.businesses.serializers.business import BusinessSerializer


def seed_businesses(ctx, company, spec, properties, kinds):
    result = []
    request = SimpleNamespace(headers={"X-Company-ID": str(company.pk)}, user=ctx.administrator)
    for name, code, indexes in spec["businesses"]:
        name = f"{name} — DEMO"
        ctx.collision(Business.objects.filter(name=name), "negocio")
        serializer = BusinessSerializer(data=dict(name=name, business_type=kinds[code].pk,
                                                  properties=[properties[index].pk for index in indexes]),
                                        context={"request": request})
        serializer.is_valid(raise_exception=True)
        result.append(ctx.track(serializer.save(company=company)))
    return result
