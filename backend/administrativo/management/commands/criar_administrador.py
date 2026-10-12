"""Cria o primeiro Administrador (Pessoa + Usuario com perfil ADMINISTRADOR).

Substitui o createsuperuser, que não sabe criar a Pessoa ligada ao Usuario.
Uso: python manage.py criar_administrador
"""

from datetime import datetime
from getpass import getpass

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from administrativo.models import Pessoa, Usuario
from administrativo.serializers import validar_senha


class Command(BaseCommand):
    help = "Cria uma Pessoa e o seu Usuario com perfil ADMINISTRADOR (acesso ao Django Admin)."

    def handle(self, *args, **options):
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
            usuario = Usuario(email=email, pessoa=pessoa, perfis=["ADMINISTRADOR"])
            try:
                validar_senha(senha, usuario)
            except Exception as exc:
                raise CommandError(f"Senha recusada: {getattr(exc, 'detail', exc)}") from None
            Usuario.objects.create_superuser(email, pessoa, senha)
        self.stdout.write(self.style.SUCCESS(f"Administrador {email} criado."))

    @staticmethod
    def _data(texto):
        try:
            return datetime.strptime(texto, "%d/%m/%Y").date()
        except ValueError:
            raise CommandError("Data inválida. Use DD/MM/AAAA.") from None


