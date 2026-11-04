from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('administrativo', '0012_funcao_pastoral'),
    ]

    operations = [
        migrations.CreateModel(
            name='ModeloMensagem',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('data_cadastro', models.DateTimeField(auto_now_add=True, verbose_name='data de cadastro')),
                ('data_atualizacao', models.DateTimeField(auto_now=True, verbose_name='data de atualização')),
                ('version', models.BigIntegerField(default=0, editable=False, verbose_name='versão')),
                ('chave', models.CharField(max_length=40, unique=True, verbose_name='chave')),
                ('texto', models.TextField(verbose_name='texto')),
            ],
            options={
                'verbose_name': 'modelo de mensagem',
                'verbose_name_plural': 'modelos de mensagem',
            },
        ),
    ]
