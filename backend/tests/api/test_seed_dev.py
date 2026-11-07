from io import StringIO

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from administrativo.models import HorarioSemanal, Membro, Pastoral, Pessoa, Usuario


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class SeedDevTests(TestCase):
    @override_settings(DEBUG=False)
    def test_recusa_fora_de_debug_sem_gravar(self):
        antes = Pessoa.objects.count()
        with self.assertRaises(CommandError):
            call_command("seed_dev", stdout=StringIO())
        self.assertEqual(Pessoa.objects.count(), antes)

    @override_settings(DEBUG=True)
    def test_idempotente_preserva_contas_e_cadastros(self):
        pessoa = Pessoa.objects.create(nome_completo="Admin existente", data_nascimento="1980-01-01")
        usuario = Usuario.objects.create_user("admin@admin", pessoa, "SenhaOriginal123!")
        call_command("seed_dev", stdout=StringIO())
        seed_pessoa = Pessoa.objects.create(nome_completo="Conta fictícia prévia", data_nascimento="1980-01-01")
        seed_admin = Usuario.objects.create_user("admin@paroquia.local", seed_pessoa)
        seed_admin.set_password("SenhaAlterada123!")
        seed_admin.save()
        antes = (Pessoa.objects.count(), Usuario.objects.count(), HorarioSemanal.objects.count())
        call_command("seed_dev", stdout=StringIO())
        self.assertEqual(antes, (Pessoa.objects.count(), Usuario.objects.count(), HorarioSemanal.objects.count()))
        self.assertEqual(Membro.objects.count(), 15)
        self.assertEqual(Pastoral.objects.count(), 2)  # Coroinhas e Acólitos
        self.assertEqual(HorarioSemanal.objects.count(), 8)
        self.assertEqual(Membro.objects.exclude(responsavel=None).count(), 5)
        usuario.refresh_from_db()
        seed_admin.refresh_from_db()
        self.assertTrue(usuario.check_password("SenhaOriginal123!"))
        self.assertTrue(seed_admin.check_password("SenhaAlterada123!"))
        self.assertEqual(usuario.pessoa.nome_completo, "Admin existente")
