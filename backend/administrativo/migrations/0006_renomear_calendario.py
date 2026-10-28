"""Renomeia tabelas e colunas sem recriar os registros existentes."""
from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0005_calendario_liturgico")]
    operations = [
        migrations.RenameModel("CalendarioLiturgico", "EscalaMes"),
        migrations.RenameField("EscalaMes", "status", "status_calendario"),
        migrations.RenameField("Missa", "calendario", "escala_mes"),
        migrations.RenameField("Missa", "data_hora", "data"),
        migrations.RenameField("Missa", "titulo", "nome"),
    ]
