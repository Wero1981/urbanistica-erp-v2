"""Escenarios ficticios estables. Los índices de inmuebles son locales a la empresa."""
from datetime import date, timedelta
from uuid import NAMESPACE_URL, uuid5

MARKER = "DEMOSTRACIÓN — Datos ficticios sin validez legal ni fiscal."
SEED_KEY = "urbanistica-demo-v1"
COMPANIES = (
    dict(prefix="DEMOENC", name="Encinos Patrimonial, S.A. de C.V.",
         trade_name="Grupo Patrimonial Encinos", rfc="EPA200115D01", bank_count=2,
         people=(("Alejandro", "Encinas Prado", "50"), ("Mariana", "Robles Vega", "30"),
                 ("Daniel", "Soto Luna", "20")),
         properties=(("03", "Casa Encinos Norte", "240", "180", 2),
                     ("03", "Casa Encinos Jardín", "320", "210", 2),
                     ("02", "Local Encinos Plaza", "140", "140", 1),
                     ("01", "Bodega Encinos Logística", "900", "650", 1),
                     ("04", "Terreno Encinos Reserva", "1500", "0", 0)),
         businesses=(("Arrendamientos Encinos", "rental", (0, 1, 2)),
                     ("Centro Logístico Encinos", "services", (3, 4)),
                     ("Comercio Encinos Plaza", "commercial", (2, 3)))),
    dict(prefix="DEMOALT", name="Altavista Inmobiliaria, S.A. de C.V.",
         trade_name="Corporativo Altavista", rfc="AIN200115D02", bank_count=3,
         people=(("Lucía", "Altamirano Ríos", "40"), ("Jorge", "Valle Medina", "30"),
                 ("Elena", "Campos Solís", "20"), ("Raúl", "Montes Vera", "10")),
         properties=(("08", "Hotel Altavista Mirador", "1800", "2400", 4),
                     ("05", "Oficinas Altavista Centro", "300", "600", 3),
                     ("02", "Local Altavista Paseo", "180", "150", 1),
                     ("06", "Airbnb Altavista Terraza", "220", "190", 2),
                     ("10", "Rancho Altavista Horizonte", "15000", "850", 1),
                     ("04", "Terreno Altavista Reserva", "3500", "0", 0)),
         businesses=(("Hospedaje Altavista", "hotel", (0, 3)),
                     ("Rentas Altavista", "rental", (1, 2, 3)),
                     ("Cultivos Altavista", "agriculture", (4, 5)),
                     ("Restaurante Altavista", "restaurant", (0, 2)))),
)


def demo_uuid(key):
    return uuid5(NAMESPACE_URL, f"urbanistica.example.test/{SEED_KEY}/{key}")


def periods(as_of):
    """Seis meses completos anteriores al mes de referencia, sin fechas futuras."""
    end = as_of.replace(day=1) - timedelta(days=1)
    result = []
    for _ in range(6):
        start = end.replace(day=1)
        result.append((start, end))
        end = start - timedelta(days=1)
    return list(reversed(result))


INCORPORATION = date(2020, 1, 15)
