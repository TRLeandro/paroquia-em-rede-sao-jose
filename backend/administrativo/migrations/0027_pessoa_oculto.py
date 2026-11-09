"""Ocultar no sistema passa a ser da Pessoa.

- Membro.oculto (0026) é removido: quem é Membro não pode ser ocultado.
- Pessoa.oculto esconde a Pessoa das listagens e escolhas de todo o sistema, exceto da
  gestão de usuários e grupos.
- membros.ocultar deixa de ser por pastoral. As pastorais gravadas nessa concessão são
  descartadas e a permissão é criada se ainda não existir.
"""

from django.db import migrations, models


def ajustar_permissao(apps, schema_editor):
    alias = schema_editor.connection.alias
    Permissao = apps.get_model("administrativo", "Permissao")
    permissao, _ = Permissao.objects.using(alias).update_or_create(
        codigo="membros.ocultar", defaults={"nome": "Ocultar no sistema", "alcance": "SEM_PASTORAL"}
    )
    for nome_modelo in ("PermissaoUsuario", "PermissaoGrupo"):
        Modelo = apps.get_model("administrativo", nome_modelo)
        for concessao in Modelo.objects.using(alias).filter(permissao=permissao):
            concessao.pastorais.clear()
            if concessao.todas_pastorais:
                concessao.todas_pastorais = False
                concessao.save(update_fields=["todas_pastorais"])


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0026_membro_oculto")]
    operations = [
        migrations.RemoveField(model_name="membro", name="oculto"),
        migrations.AddField(
            model_name="pessoa",
            name="oculto",
            field=models.BooleanField(default=False, verbose_name="ocultar no sistema"),
        ),
        migrations.RunPython(ajustar_permissao, migrations.RunPython.noop),
    ]
