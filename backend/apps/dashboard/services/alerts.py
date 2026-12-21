"""Alertas informativas del dashboard ejecutivo."""


def get_dashboard_alerts(patrimonial, operating, businesses):
    """Identifica situaciones que requieren atención."""

    alerts = []

    properties_without_value = patrimonial["properties"]["without_value"]

    vehicles_without_value = patrimonial["vehicles"]["without_value"]

    if properties_without_value:
        alerts.append(
            {
                "code": "properties_without_value",
                "severity": "warning",
                "title": "Inmuebles sin valor de adquisición",
                "count": properties_without_value,
                "module": "properties",
            }
        )

    if vehicles_without_value:
        alerts.append(
            {
                "code": "vehicles_without_value",
                "severity": "warning",
                "title": "Vehículos sin valor de adquisición",
                "count": vehicles_without_value,
                "module": "properties",
            }
        )

    if operating["movement_count"] == 0:
        alerts.append(
            {
                "code": "without_movements",
                "severity": "info",
                "title": "Sin movimientos en el periodo",
                "count": 0,
                "module": "businesses",
            }
        )

    businesses_with_losses = [
        business for business in businesses if business["profit"] < 0
    ]

    if businesses_with_losses:
        alerts.append(
            {
                "code": "businesses_with_losses",
                "severity": "warning",
                "title": "Negocios con resultado operativo negativo",
                "count": len(businesses_with_losses),
                "module": "businesses",
            }
        )

    businesses_without_movements = patrimonial["businesses"]["count"] - len(businesses)

    if businesses_without_movements > 0:
        alerts.append(
            {
                "code": "businesses_without_movements",
                "severity": "info",
                "title": "Negocios sin movimientos en el periodo",
                "count": businesses_without_movements,
                "module": "businesses",
            }
        )

    return alerts
