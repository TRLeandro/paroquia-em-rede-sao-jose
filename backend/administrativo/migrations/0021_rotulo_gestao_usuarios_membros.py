from django.db import migrations


def atualizar_rotulo(apps, schema_editor):
    apps.get_model("administrativo", "Permissao").objects.using(schema_editor.connection.alias).filter(
        codigo="coordenacoes.gerenciar"
    ).update(nome="Gerenciar usuários em Membros")


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0020_coordenacoes_delegadas")]
    operations = [migrations.RunPython(atualizar_rotulo, migrations.RunPython.noop)]
