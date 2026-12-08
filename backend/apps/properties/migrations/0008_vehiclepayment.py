import django.core.validators
import django.db.models.deletion
import uuid
from decimal import Decimal
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('properties', '0007_remove_property_rental_status_alter_asset_status_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='VehiclePayment',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('method', models.CharField(choices=[('cash', 'Efectivo'), ('transfer', 'Transferencia'), ('check', 'Cheque'), ('card', 'Tarjeta')], max_length=20)),
                ('bank', models.CharField(blank=True, max_length=200)),
                ('date', models.DateField()),
                ('amount', models.DecimalField(decimal_places=2, max_digits=16, validators=[django.core.validators.MinValueValidator(Decimal('0.01'))])),
                ('reference', models.CharField(blank=True, max_length=200)),
                ('vehicle', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='payments', to='properties.vehicle')),
            ],
            options={
                'db_table': 'properties_vehicle_payments',
                'ordering': ['date', 'id'],
            },
        ),
    ]
