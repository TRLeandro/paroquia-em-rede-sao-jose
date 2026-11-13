"""Remove a permissão escalas.aplicar_algoritmo: o endpoint saiu e o algoritmo agora é escolhido em gerar-escala-previa."""

from django.db import migrations

CODIGO = "escalas.aplicar_algoritmo"


def remover(apps, schema_editor):
    alias = schema_editor.connection.alias
    for nome in ("PermissaoUsuario", "PermissaoGrupo"):
        apps.get_model("administrativo", nome).objects.using(alias).filter(permissao__codigo=CODIGO).delete()
    Nomeacao = apps.get_model("administrativo", "NomeacaoCoordenacao")
    for nomeacao in Nomeacao.objects.using(alias).all():
        if CODIGO in (nomeacao.permissoes or []):
            nomeacao.permissoes = [c for c in nomeacao.permissoes if c != CODIGO]
            nomeacao.save(update_fields=["permissoes"])
    apps.get_model("administrativo", "Permissao").objects.using(alias).filter(codigo=CODIGO).delete()


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0032_tipo_missa_outra")]
    operations = [migrations.RunPython(remover, migrations.RunPython.noop)]
