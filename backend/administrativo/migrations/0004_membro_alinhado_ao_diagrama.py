"""Alinha Membro e Responsavel ao diagrama de classes (docs/diagramas/administrativo.plantuml)."""

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("administrativo", "0003_limpa_dados_de_membros"),
    ]

    operations = [
        # Responsável passa a ser uma Pessoa.
        migrations.RemoveField(model_name="membro", name="responsavel"),
        migrations.DeleteModel(name="ResponsavelLegal"),
        migrations.CreateModel(
            name="Responsavel",
            fields=[
                ("pessoa_ptr", models.OneToOneField(
                    on_delete=django.db.models.deletion.CASCADE, parent_link=True, primary_key=True,
                    related_name="como_responsavel", serialize=False, to="administrativo.pessoa",
                )),
            ],
            options={
                "verbose_name": "responsável",
                "verbose_name_plural": "responsáveis",
                "ordering": ["nome_completo"],
            },
            bases=("administrativo.pessoa",),
        ),
        migrations.AddField(
            model_name="membro",
            name="responsavel",
            field=models.ForeignKey(
                blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="membros",
                to="administrativo.responsavel", verbose_name="responsável",
            ),
        ),
        # Homologação: só o status de aprovação; ativo/inativo fica em Pessoa.ativo.
        migrations.RemoveField(model_name="membro", name="consentimento_lgpd"),
        migrations.RemoveField(model_name="membro", name="homologado_em"),
        migrations.RemoveField(model_name="membro", name="homologado_por"),
        migrations.RemoveField(model_name="membro", name="motivo_reprovacao"),
        migrations.RemoveField(model_name="membro", name="motivo_desativacao"),
        migrations.RemoveField(model_name="membro", name="status"),
        migrations.AddField(
            model_name="membro",
            name="status_aprovacao",
            field=models.CharField(
                choices=[("PENDENTE", "Pendente"), ("APROVADO", "Aprovado"), ("RECUSADO", "Recusado")],
                default="PENDENTE", max_length=10, verbose_name="status de aprovação",
            ),
        ),
        # Consentimento LGPD vale para toda Pessoa.
        migrations.AddField(
            model_name="pessoa",
            name="data_consentimento_lgpd",
            field=models.DateTimeField(blank=True, null=True, verbose_name="data do consentimento LGPD"),
        ),
    ]
