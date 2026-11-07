from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('administrativo', '0011_escalacao_convocacao_direta'),
    ]

    operations = [
        migrations.CreateModel(
            name='FuncaoPastoral',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('data_cadastro', models.DateTimeField(auto_now_add=True, verbose_name='data de cadastro')),
                ('data_atualizacao', models.DateTimeField(auto_now=True, verbose_name='data de atualização')),
                ('version', models.BigIntegerField(default=0, editable=False, verbose_name='versão')),
                ('nome', models.CharField(max_length=60, verbose_name='nome')),
                ('pastoral', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='funcoes', to='administrativo.pastoral')),
            ],
            options={
                'verbose_name': 'função da pastoral',
                'verbose_name_plural': 'funções das pastorais',
                'ordering': ['pastoral__nome', 'nome'],
                'constraints': [models.UniqueConstraint(fields=('pastoral', 'nome'), name='uniq_funcao_pastoral_nome')],
            },
        ),
        migrations.AddField(
            model_name='escalacao',
            name='funcao',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='escalacoes', to='administrativo.funcaopastoral', verbose_name='função'),
        ),
    ]
