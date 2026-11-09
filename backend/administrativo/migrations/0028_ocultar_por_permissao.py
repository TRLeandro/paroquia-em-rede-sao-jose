"""Ocultar no sistema passa a ser a permissão membros.ocultar, sem campo na Pessoa.

Quem foi marcado com Pessoa.oculto (0027) e tem conta recebe a permissão permitida, para
continuar oculto. Depois o campo é removido.
"""

from django.db import migrations


def converter_marcas(apps, schema_editor):
    alias = schema_editor.connection.alias
    Permissao = apps.get_model("administrativo", "Permissao")
    PermissaoUsuario = apps.get_model("administrativo", "PermissaoUsuario")
    Usuario = apps.get_model("administrativo", "Usuario")
    permissao = Permissao.objects.using(alias).filter(codigo="membros.ocultar").first()
    if permissao is None:
        return
    for usuario in Usuario.objects.using(alias).filter(pessoa__oculto=True):
        PermissaoUsuario.objects.using(alias).update_or_create(
            usuario=usuario, permissao=permissao, defaults={"permitido": True, "todas_pastorais": False}
        )


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0027_pessoa_oculto")]
    operations = [
        migrations.RunPython(converter_marcas, migrations.RunPython.noop),
        migrations.RemoveField(model_name="pessoa", name="oculto"),
    ]
