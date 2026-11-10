"""Confirmação só com senha para a gestão de acessos, separada da confirmação com código."""

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0028_ocultar_por_permissao")]

    operations = [
        migrations.AddField(
            model_name="sessaousuario",
            name="senha_confirmada_em",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
