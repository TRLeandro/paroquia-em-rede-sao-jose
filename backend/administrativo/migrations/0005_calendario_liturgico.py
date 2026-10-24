import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("administrativo", "0004_membro_alinhado_ao_diagrama"),
    ]

    operations = [
        migrations.CreateModel(
            name="CalendarioLiturgico",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("data_cadastro", models.DateTimeField(auto_now_add=True, verbose_name="data de cadastro")),
                ("data_atualizacao", models.DateTimeField(auto_now=True, verbose_name="data de atualização")),
                ("version", models.BigIntegerField(default=0, editable=False, verbose_name="versão")),
                ("ano", models.PositiveSmallIntegerField(verbose_name="ano")),
                ("mes", models.PositiveSmallIntegerField(verbose_name="mês")),
                ("descricao", models.TextField(blank=True, default="", verbose_name="descrição")),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("RASCUNHO", "Rascunho"),
                            ("PENDENTE_APROVACAO", "Pendente aprovação"),
                            ("PUBLICADO", "Publicado"),
                            ("CANCELADO", "Cancelado"),
                        ],
                        default="RASCUNHO",
                        max_length=20,
                        verbose_name="status",
                    ),
                ),
                ("aprovado_em", models.DateTimeField(blank=True, null=True, verbose_name="aprovado em")),
                (
                    "aprovado_por",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="calendarios_aprovados",
                        to=settings.AUTH_USER_MODEL,
                        verbose_name="aprovado por",
                    ),
                ),
                (
                    "criado_por",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="calendarios_criados",
                        to=settings.AUTH_USER_MODEL,
                        verbose_name="criado por",
                    ),
                ),
            ],
            options={
                "verbose_name": "calendário litúrgico",
                "verbose_name_plural": "calendários litúrgicos",
                "ordering": ["ano", "mes"],
                "constraints": [
                    models.UniqueConstraint(fields=("ano", "mes"), name="uniq_calendario_ano_mes"),
                    models.CheckConstraint(
                        condition=models.Q(("mes__gte", 1), ("mes__lte", 12)),
                        name="calendario_mes_valido",
                    ),
                ],
            },
        ),
        migrations.CreateModel(
            name="Missa",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("data_hora", models.DateTimeField(verbose_name="data e hora")),
                ("titulo", models.CharField(default="Missa", max_length=150, verbose_name="título")),
                ("vagas_coroinhas", models.PositiveIntegerField(default=0, verbose_name="vagas coroinhas")),
                ("vagas_acolitos", models.PositiveIntegerField(default=0, verbose_name="vagas acólitos")),
                ("esporadica", models.BooleanField(default=False, verbose_name="esporádica")),
                ("is_solene", models.BooleanField(default=False, verbose_name="é solene")),
                (
                    "calendario",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="missas",
                        to="administrativo.calendarioliturgico",
                    ),
                ),
            ],
            options={
                "verbose_name": "missa",
                "verbose_name_plural": "missas",
                "ordering": ["data_hora"],
            },
        ),
    ]
