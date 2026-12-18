from apps.businesses.models import Participation
from apps.businesses.services.participation import validate_participation


def seed_participations(ctx, business, partners, start):
    for partner in partners:
        data = dict(partner=partner, percentage=partner.ownership_percentage, start_date=start)
        validate_participation(business, data)
        ctx.create(Participation, business=business, **data)
