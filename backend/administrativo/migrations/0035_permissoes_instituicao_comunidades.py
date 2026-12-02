"""Registra no banco as novas permissões de identidade institucional e comunidades (negadas por padrão)."""

from django.db import migrations

NOVAS_PERMISSOES = (
    ("instituicao.consultar", "Consultar identidade da paróquia e escala", "SEM_PASTORAL"),
    ("instituicao.editar", "Editar identidade da paróquia e escala", "SEM_PASTORAL"),
    ("comunidades.consultar", "Consultar comunidades e capelas", "GLOBAL"),
    ("comunidades.cadastrar", "Cadastrar comunidades e capelas", "GLOBAL"),
    ("comunidades.editar", "Editar comunidades e capelas", "GLOBAL"),
    ("comunidades.excluir", "Excluir comunidades e capelas", "GLOBAL"),
)


def inserir_permissoes(apps, schema_editor):
    alias = schema_editor.connection.alias
    Permissao = apps.get_model("administrativo", "Permissao")
    for codigo, nome, alcance in NOVAS_PERMISSOES:
        Permissao.objects.using(alias).get_or_create(
            codigo=codigo,
            defaults={"nome": nome, "alcance": alcance},
        )


def remover_permissoes(apps, schema_editor):
    alias = schema_editor.connection.alias
    Permissao = apps.get_model("administrativo", "Permissao")
    codigos = [item[0] for item in NOVAS_PERMISSOES]
    Permissao.objects.using(alias).filter(codigo__in=codigos).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("administrativo", "0034_instituicao_e_comunidades"),
    ]

    operations = [
        migrations.RunPython(inserir_permissoes, remover_permissoes),
    ]
