"""Cria ou recupera a raiz única; nenhuma conta comum é criada por perfil."""

from datetime import datetime
from getpass import getpass

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from administrativo.models import Pessoa, Usuario
from administrativo.serializers import validar_senha


class Command(BaseCommand):
    help = "Cria a raiz única, ou recupera sua senha exclusivamente pelo terminal."

    def add_arguments(self, parser):
        parser.add_argument("--redefinir", action="store_true", help="Redefine a senha da raiz existente pelo terminal.")

    def handle(self, *args, **options):
        raiz = Usuario.objects.filter(is_superuser=True).first()
        if options["redefinir"]:
            if raiz is None:
                raise CommandError("Não existe raiz para recuperar.")
            senha = getpass("Nova senha: ")
            if senha != getpass("Nova senha (de novo): "):
                raise CommandError("As senhas não conferem.")
            validar_senha(senha, raiz)
            raiz.set_password(senha)
            raiz.conta_ativa = True
            raiz.save()
            self.stdout.write(self.style.SUCCESS("Raiz recuperada pelo terminal."))
            return
        if raiz:
            raise CommandError("Já existe uma raiz. Use --redefinir para recuperar a senha pelo terminal.")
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
            usuario = Usuario(email=email, pessoa=pessoa)
            try:
                validar_senha(senha, usuario)
            except Exception as exc:
                raise CommandError(f"Senha recusada: {getattr(exc, 'detail', exc)}") from None
            Usuario.objects.create_superuser(email, pessoa, senha)
        self.stdout.write(self.style.SUCCESS("Conta raiz criada. Configure usuários e modelos pela aplicação."))

    @staticmethod
    def _data(texto):
        try:
            return datetime.strptime(texto, "%d/%m/%Y").date()
        except ValueError:
            raise CommandError("Data inválida. Use DD/MM/AAAA.") from None


