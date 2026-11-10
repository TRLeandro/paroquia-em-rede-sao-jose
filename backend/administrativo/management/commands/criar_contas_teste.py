"""Contas fictícias para testar permissões por tela. Exclusivo de DEBUG; nunca toca em contas existentes."""

from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from administrativo.catalogo_acessos import CATALOGO
from administrativo.models import Pastoral, Permissao, PermissaoUsuario, Pessoa, Usuario

SENHA = "Teste1234"
DOMINIO = "@teste.local"
COR = ["Coroinhas"]

# código da permissão -> None (todas as pastorais / sem alcance) ou lista de nomes de pastoral
CONTAS = {
    "sem-nada": {},
    "so-membros": {"membros.consultar": COR},
    "liturgia": {"liturgia.consultar": None, "liturgia.consultar_anos": None, "liturgia.importar": None},
    "mensagens": {"mensagens.consultar": None, "mensagens.editar": None},
    "pastorais-funcoes": {
        "pastorais.consultar": None,
        "pastorais.cadastrar": None,
        "pastorais.editar": None,
        "funcoes.consultar": None,
        "funcoes.cadastrar": None,
    },
    "wa-ver": {"whatsapp.consultar": None},
    "wa-reconectar": {"whatsapp.consultar": None, "whatsapp.reconectar": None},
    "coord-cor": {
        "membros.consultar": COR,
        "membros.cadastrar": COR,
        "membros.editar": COR,
        "painel.consultar": COR,
        "calendario.consultar": None,
        "disponibilidades.consultar": COR,
        "escalas.consultar": COR,
        "escalas.gerar_previa": COR,
        "escalas.adicionar": COR,
        "escalas.remover": COR,
        "escalas.definir_funcao": COR,
        "escalas.enviar_aprovacao": None,
    },
    "aprovador": {
        "painel.consultar": None,
        "calendario.consultar": None,
        "calendario.homologar": None,
        "escalas.consultar": None,
        "escalas.publicar": None,
        "membros.consultar": None,
        "membros.homologar": None,
    },
}


class Command(BaseCommand):
    help = f"Cria contas {DOMINIO} (senha {SENHA}) com conjuntos de permissões diferentes. Use --remover para apagá-las."

    def add_arguments(self, parser):
        parser.add_argument("--remover", action="store_true", help="Apaga as contas de teste e suas pessoas.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("criar_contas_teste exige DEBUG=true; nada foi alterado.")
        if options["remover"]:
            for conta in Usuario.objects.filter(email__endswith=DOMINIO, is_superuser=False):
                pessoa = conta.pessoa
                conta.delete()
                pessoa.delete()
                self.stdout.write(f"removida {conta.email}")
            return
        for nome, concessoes in CONTAS.items():
            email = f"{nome}{DOMINIO}"
            if Usuario.objects.filter(email=email).exists():
                self.stdout.write(f"já existe {email}")
                continue
            pessoa = Pessoa.objects.create(
                nome_completo=f"Teste {nome}",
                data_nascimento=date(1990, 1, 1),
                data_consentimento_lgpd=timezone.now(),  # pula a tela de aceite do termo
            )
            conta = Usuario.objects.create_user(email, pessoa, SENHA)
            for codigo, escopo in concessoes.items():
                info = CATALOGO[codigo]
                permissao, _ = Permissao.objects.get_or_create(codigo=codigo, defaults=info)
                grant = PermissaoUsuario.objects.create(
                    usuario=conta,
                    permissao=permissao,
                    permitido=True,
                    todas_pastorais=info["alcance"] == "POR_PASTORAL" and escopo is None,
                )
                if escopo:
                    grant.pastorais.set([Pastoral.objects.get_or_create(nome=n)[0] for n in escopo])
            self.stdout.write(self.style.SUCCESS(f"criada {email}"))
