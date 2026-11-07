import django.db.models.deletion
from django.db import migrations, models


def vincular_ultimos_modelos(apps, schema_editor):
    Usuario = apps.get_model("administrativo", "Usuario")
    Grupo = apps.get_model("administrativo", "GrupoModelo")
    alias = schema_editor.connection.alias
    for grupo in Grupo.objects.using(alias).all().iterator():
        Usuario.objects.using(alias).filter(
            ultimo_modelo_nome=grupo.nome,
            ultimo_modelo_aplicado_em__gte=grupo.data_cadastro,
        ).update(ultimo_modelo_id=grupo.pk)


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0018_grupomodelo_permissao_permissaogrupo_and_more")]

    operations = [
        migrations.AddField(
            model_name="usuario",
            name="ultimo_modelo",
            field=models.ForeignKey(
                blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                related_name="ultimas_aplicacoes", to="administrativo.grupomodelo",
            ),
        ),
        migrations.RunPython(vincular_ultimos_modelos, migrations.RunPython.noop),
    ]
