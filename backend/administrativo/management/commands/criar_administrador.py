"""Cria um Administrador ou um Pároco (Pessoa + Usuario com o perfil escolhido).

Substitui o createsuperuser, que não sabe criar a Pessoa ligada ao Usuario.
Pároco e Administrador só são criados por aqui (ou pelo Django Admin); o
Coordenador entra pela tela Perfis de acesso (Promover).

Uso:
  python manage.py criar_administrador                    # Administrador
  python manage.py criar_administrador --perfil PAROCO    # Pároco
"""

from datetime import datetime
from getpass import getpass

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from administrativo.models import Perfil, Pessoa, Usuario
from administrativo.serializers import validar_senha


class Command(BaseCommand):
    help = "Cria uma Pessoa e o seu Usuario com perfil ADMINISTRADOR (padrão) ou PAROCO."

    def add_arguments(self, parser):
        parser.add_argument(
            "--perfil",
            choices=[Perfil.ADMINISTRADOR, Perfil.PAROCO],
            default=Perfil.ADMINISTRADOR,
            help="Perfil da nova conta: ADMINISTRADOR (acesso ao Django Admin) ou PAROCO.",
        )

    def handle(self, *args, **options):
        perfil = options["perfil"]
        nome = input("Nome completo: ").strip()
        nascimento = self._data(input("Data de nascimento (DD/MM/AAAA): ").strip())
        telefone = input("Telefone (opcional): ").strip()
        email = input("E-mail: ").strip().lower()
        if not nome or not email:
            raise CommandError("Nome e e-mail são obrigatórios.")
        if Usuario.objects.filter(email__iexact=email).exists():
            raise CommandError("Já existe um usuário com este e-mail.")

        senha = getpass("Senha: ")
        if senha != getpass("Senha (de novo): "):
            raise CommandError("As senhas não conferem.")

        with transaction.atomic():
            pessoa = Pessoa.objects.create(nome_completo=nome, data_nascimento=nascimento, telefone=telefone)
            usuario = Usuario(email=email, pessoa=pessoa, perfis=[perfil])
            try:
                validar_senha(senha, usuario)
            except Exception as exc:
                raise CommandError(f"Senha recusada: {getattr(exc, 'detail', exc)}") from None
            if perfil == Perfil.ADMINISTRADOR:
                Usuario.objects.create_superuser(email, pessoa, senha)
            else:
                # Pároco usa o sistema, mas não entra no Django Admin.
                Usuario.objects.create_user(email, pessoa, [Perfil.PAROCO], senha)
        nome_perfil = "Administrador" if perfil == Perfil.ADMINISTRADOR else "Pároco"
        self.stdout.write(self.style.SUCCESS(f"{nome_perfil} {email} criado."))

    @staticmethod
    def _data(texto):
        try:
            return datetime.strptime(texto, "%d/%m/%Y").date()
        except ValueError:
            raise CommandError("Data inválida. Use DD/MM/AAAA.") from None


