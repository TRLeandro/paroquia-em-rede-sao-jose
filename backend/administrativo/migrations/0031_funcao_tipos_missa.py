from django.db import migrations, models

import administrativo.models


class Migration(migrations.Migration):

    dependencies = [
        ("administrativo", "0030_membro_habilidades"),
    ]

    operations = [
        migrations.AddField(
            model_name="funcaopastoral",
            name="tipos_missa",
            field=models.JSONField(default=administrativo.models.todos_tipos_missa, verbose_name="categorias de missa"),
        ),
    ]
