from django.db import migrations, models

import administrativo.models

TIPOS = [("DOMINICAL", "Dominical"), ("COMUM", "Comum"), ("SOLENE", "Solene"), ("OUTRA", "Outras missas")]


def incluir_outra(apps, schema_editor):
    # Funções que já valiam para tudo passam a valer também em "Outras missas".
    FuncaoPastoral = apps.get_model("administrativo", "FuncaoPastoral")
    for f in FuncaoPastoral.objects.all():
        if set(f.tipos_missa or []) >= {"COMUM", "DOMINICAL", "SOLENE"} and "OUTRA" not in f.tipos_missa:
            f.tipos_missa = [*f.tipos_missa, "OUTRA"]
            f.save(update_fields=["tipos_missa"])


class Migration(migrations.Migration):

    dependencies = [
        ("administrativo", "0031_funcao_tipos_missa"),
    ]

    operations = [
        migrations.AlterField(
            model_name="missa", name="tipo_missa",
            field=models.CharField(choices=TIPOS, default="COMUM", max_length=10)),
        migrations.AlterField(
            model_name="horariosemanal", name="tipo_missa",
            field=models.CharField(choices=TIPOS, default="COMUM", max_length=10)),
        migrations.AlterField(
            model_name="celebracaoliturgica", name="tipo_missa",
            field=models.CharField(choices=TIPOS, default="COMUM", max_length=10)),
        migrations.AlterField(
            model_name="configuracaotipomissa", name="tipo_missa",
            field=models.CharField(choices=TIPOS, max_length=10)),
        migrations.AlterField(
            model_name="funcaopastoral", name="tipos_missa",
            field=models.JSONField(default=administrativo.models.todos_tipos_missa, verbose_name="categorias de missa")),
        migrations.RunPython(incluir_outra, migrations.RunPython.noop),
    ]
