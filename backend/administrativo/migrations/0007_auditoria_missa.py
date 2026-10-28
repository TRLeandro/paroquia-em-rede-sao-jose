from django.db import migrations, models
from django.utils import timezone


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0006_renomear_calendario")]
    operations = [
        migrations.AddField("missa", "data_cadastro", models.DateTimeField(auto_now_add=True, default=timezone.now,
                            verbose_name="data de cadastro"), preserve_default=False),
    ]
