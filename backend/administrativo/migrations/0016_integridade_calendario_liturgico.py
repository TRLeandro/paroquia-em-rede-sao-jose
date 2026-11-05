from django.db import migrations, models
from django.db.models import Count


def limpar_status_legados(apps, schema_editor):
    Mes = apps.get_model('administrativo', 'EscalaMes')
    alias = schema_editor.connection.alias
    # Limpeza dos dados históricos autorizada pelo mantenedor; exclui os dependentes por cascade.
    Mes.objects.using(alias).filter(status_calendario='CANCELADO').delete()
    Mes.objects.using(alias).filter(status_escala='CANCELADA').delete()


def consolidar_duplicadas(apps, schema_editor):
    Celebracao = apps.get_model('administrativo', 'CelebracaoLiturgica')
    Missa = apps.get_model('administrativo', 'Missa')
    alias = schema_editor.connection.alias
    duplicadas = list(Celebracao.objects.using(alias).values('data', 'nome').annotate(n=Count('pk')).filter(n__gt=1))
    for grupo in duplicadas:
        registros = Celebracao.objects.using(alias).filter(data=grupo['data'], nome=grupo['nome']).order_by('pk')
        principal = registros.first()
        outras = registros.exclude(pk=principal.pk)
        if outras.filter(padrao=True).exists():
            Celebracao.objects.using(alias).filter(pk=principal.pk).update(padrao=True)
        Missa.objects.using(alias).filter(celebracao_id__in=outras.values('pk')).update(celebracao_id=principal.pk)
        outras.delete()


class Migration(migrations.Migration):
    dependencies = [('administrativo', '0015_remove_status_e_tabelas_legadas')]
    operations = [
        migrations.AlterField(model_name='missa', name='nome', field=models.CharField(default='Missa', max_length=200)),
        migrations.RunPython(limpar_status_legados, reverse_code=migrations.RunPython.noop),
        migrations.RunPython(consolidar_duplicadas, reverse_code=migrations.RunPython.noop),
        # Valida os FKs adiados antes do ALTER TABLE da constraint de unicidade.
        migrations.RunSQL('SET CONSTRAINTS ALL IMMEDIATE', reverse_sql=migrations.RunSQL.noop),
        migrations.AddConstraint(model_name='celebracaoliturgica', constraint=models.UniqueConstraint(
            fields=('data', 'nome'), name='uniq_celebracao_data_nome')),
    ]
