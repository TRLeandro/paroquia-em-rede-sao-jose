"""Ajustes de catálogo da revisão de segurança.

- Nova permissão acessos.consultar (leitura de usuários e grupos). Quem já tinha
  acessos.gerenciar recebe também a consulta, que passa a ser dependência da gestão.
- coordenacoes.gerenciar deixa de ser POR_PASTORAL: o alcance nunca limitou nada.
  As pastorais gravadas nessa concessão são descartadas.
- Rótulo de lgpd.revogar explicita que a ação é irreversível.
"""

from django.db import migrations

CONSULTA = {"codigo": "acessos.consultar", "nome": "Consultar usuários e grupos", "alcance": "SEM_PASTORAL"}


def aplicar(apps, schema_editor):
    alias = schema_editor.connection.alias
    Permissao = apps.get_model("administrativo", "Permissao")
    consulta, _ = Permissao.objects.using(alias).update_or_create(
        codigo=CONSULTA["codigo"], defaults={"nome": CONSULTA["nome"], "alcance": CONSULTA["alcance"]}
    )
    Permissao.objects.using(alias).filter(codigo="coordenacoes.gerenciar").update(alcance="SEM_PASTORAL")
    Permissao.objects.using(alias).filter(codigo="lgpd.revogar").update(
        nome="Revogar consentimento e anonimizar (irreversível)"
    )
    for nome_modelo, chave in (("PermissaoUsuario", "usuario_id"), ("PermissaoGrupo", "grupo_id")):
        Modelo = apps.get_model("administrativo", nome_modelo)
        for concessao in Modelo.objects.using(alias).filter(permissao__codigo="coordenacoes.gerenciar"):
            concessao.pastorais.clear()
            if concessao.todas_pastorais:
                concessao.todas_pastorais = False
                concessao.save(update_fields=["todas_pastorais"])
        for concessao in Modelo.objects.using(alias).filter(permissao__codigo="acessos.gerenciar", permitido=True):
            Modelo.objects.using(alias).update_or_create(
                **{chave: getattr(concessao, chave)}, permissao=consulta, defaults={"permitido": True, "todas_pastorais": False}
            )


class Migration(migrations.Migration):
    dependencies = [("administrativo", "0022_modelos_gerais_gestao_usuarios")]
    operations = [migrations.RunPython(aplicar, migrations.RunPython.noop)]
