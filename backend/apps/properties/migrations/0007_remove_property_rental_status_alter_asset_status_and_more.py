import django.core.validators
import django.db.models.deletion
from decimal import Decimal
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('properties', '0006_property_rental_status'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='property',
            name='rental_status',
        ),
        migrations.AlterField(
            model_name='asset',
            name='status',
            field=models.CharField(choices=[('active', 'Activo'), ('inactive', 'Inactivo'), ('sold', 'Vendido')], default='active', max_length=20),
        ),
        migrations.CreateModel(
            name='AssetOperation',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('kind', models.CharField(choices=[('acquisition', 'Adquisición'), ('sale', 'Venta'), ('repurchase', 'Recompra')], max_length=20)),
                ('date', models.DateField()),
                ('amount', models.DecimalField(decimal_places=2, max_digits=16, validators=[django.core.validators.MinValueValidator(Decimal('0.01'))])),
                ('counterparty', models.CharField(blank=True, max_length=200)),
                ('reference', models.CharField(blank=True, max_length=200)),
                ('description', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('asset', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='operations', to='properties.asset')),
            ],
            options={
                'db_table': 'properties_asset_operations',
                'ordering': ['-date', '-id'],
                'constraints': [models.CheckConstraint(condition=models.Q(('amount__gt', 0)), name='asset_operation_positive_amount')],
            },
        ),
        migrations.CreateModel(
            name='Vehicle',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('vehicle_type', models.CharField(blank=True, max_length=80)),
                ('brand', models.CharField(max_length=100)),
                ('model', models.CharField(max_length=150)),
                ('year', models.PositiveSmallIntegerField(blank=True, null=True, validators=[django.core.validators.MinValueValidator(1886), django.core.validators.MaxValueValidator(2200)])),
                ('vin', models.CharField(blank=True, db_index=True, max_length=17)),
                ('plates', models.CharField(blank=True, max_length=20)),
                ('color', models.CharField(blank=True, max_length=50)),
                ('acquisition_date', models.DateField(blank=True, null=True)),
                ('seller', models.CharField(blank=True, max_length=200)),
                ('initial_value', models.DecimalField(blank=True, decimal_places=2, max_digits=16, null=True, validators=[django.core.validators.MinValueValidator(Decimal('0'))])),
                ('registration_state', models.CharField(blank=True, max_length=100)),
                ('notes', models.TextField(blank=True)),
                ('asset', models.OneToOneField(on_delete=django.db.models.deletion.PROTECT, related_name='vehicle_detail', to='properties.asset')),
            ],
            options={
                'db_table': 'properties_vehicles',
                'constraints': [models.UniqueConstraint(fields=('asset', 'vin'), name='vehicle_unique_vin_per_asset')],
            },
        ),
    ]
