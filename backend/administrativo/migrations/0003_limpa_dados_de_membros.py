"""Apaga os membros e responsáveis de teste antes de alinhar Membro ao diagrama.

O formato novo exige data de nascimento do responsável (que passa a ser uma Pessoa)
e troca os status, então os dados antigos não têm como ser convertidos. Ainda não há
produção. Pastorais e usuários (com as suas pessoas) são mantidos.
"""

from django.db import migrations


def limpar(apps, schema_editor):
    Membro = apps.get_model("administrativo", "Membro")
    ResponsavelLegal = apps.get_model("administrativo", "ResponsavelLegal")
    Pessoa = apps.get_model("administrativo", "Pessoa")

    # Só as linhas de Membro; a Pessoa de quem também tem login é mantida.
    Membro.objects.all()._raw_delete(schema_editor.connection.alias)
    ResponsavelLegal.objects.all().delete()
    Pessoa.objects.filter(usuario__isnull=True).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("administrativo", "0002_responsavellegal_membro"),
    ]

    operations = [
        migrations.RunPython(limpar, migrations.RunPython.noop),
    ]
