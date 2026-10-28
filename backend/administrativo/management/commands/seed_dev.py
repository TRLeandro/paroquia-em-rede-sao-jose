"""Dados fictícios locais; nunca atualiza contas ou cadastros existentes."""

from datetime import date, time

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from administrativo.models import (
    ConfiguracaoTipoMissa,
    HorarioSemanal,
    Membro,
    Pastoral,
    Perfil,
    Pessoa,
    Responsavel,
    StatusAprovacao,
    TipoMissa,
    Usuario,
    VagasPastoral,
)

SENHA_DEV = "DevParoquia123!"


class Command(BaseCommand):
    help = "Cria dados fictícios idempotentes, exclusivamente com DEBUG=true."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_dev exige DEBUG=true; nenhum dado foi alterado.")

        pastorais = [Pastoral.objects.get_or_create(nome=nome)[0]
                     for nome in ("Coroinhas", "Acólitos", "Cerimoniários")]
        contas = [
            ("admin@paroquia.local", "Administrador de demonstração", Perfil.ADMINISTRADOR, None),
            ("paroco@paroquia.local", "Pároco de demonstração", Perfil.PAROCO, None),
            *[(f"{slug}@paroquia.local", f"Coordenação de {p.nome}", Perfil.COORDENADOR, p)
              for slug, p in zip(("coroinhas", "acolitos", "cerimoniarios"), pastorais, strict=True)],
        ]
        for email, nome, perfil, pastoral in contas:
            # A senha e os vínculos de uma conta existente são preservados.
            if Usuario.objects.filter(email__iexact=email).exists():
                continue
            pessoa = Pessoa.objects.create(nome_completo=nome, data_nascimento=date(1985, 1, 15), telefone="11900000000")
            Usuario.objects.create_user(email, pessoa, [perfil], SENHA_DEV, pastoral=pastoral)

        for i in range(15):
            nome = f"Membro fictício {i + 1:02d}"
            if Pessoa.objects.filter(nome_completo=nome).exists():
                continue
            menor = i % 3 == 0
            responsavel = None
            if menor:
                responsavel, _ = Responsavel.objects.get_or_create(
                    nome_completo=f"Responsável fictício {i + 1:02d}",
                    defaults={"data_nascimento": date(1980, 2, 10), "telefone": f"1190000{i:04d}"},
                )
            Membro.objects.create(
                nome_completo=nome,
                data_nascimento=date(date.today().year - (12 if menor else 25), 1, 10),
                telefone="" if menor else f"1190001{i:04d}",
                pastoral=pastorais[i % 3],
                responsavel=responsavel,
                status_aprovacao=StatusAprovacao.APROVADO,
            )

        for p in pastorais:
            for tipo in TipoMissa.values:
                ConfiguracaoTipoMissa.objects.get_or_create(
                    pastoral=p, tipo_missa=tipo,
                    defaults={"quantidade_membros_sugerida": 1 if p.nome == "Cerimoniários" else 2},
                )
        grade = [(dia, time(19, 30), "Missa Semanal", TipoMissa.COMUM) for dia in range(1, 6)]
        grade += [(6, time(18), "Vigília Dominical", TipoMissa.DOMINICAL),
                  (0, time(8), "Missa Dominical", TipoMissa.DOMINICAL),
                  (0, time(19), "Missa Dominical", TipoMissa.DOMINICAL)]
        for dia, hora, nome, tipo in grade:
            horario, criado = HorarioSemanal.objects.get_or_create(
                dia_semana=dia, hora=hora, defaults={"nome": nome, "tipo_missa": tipo},
            )
            if criado:
                for p in pastorais:
                    config = ConfiguracaoTipoMissa.objects.get(pastoral=p, tipo_missa=tipo)
                    VagasPastoral.objects.create(horario=horario, pastoral=p, vagas=config.quantidade_membros_sugerida)
        self.stdout.write(self.style.SUCCESS("Seed de desenvolvimento concluído; registros existentes preservados."))
