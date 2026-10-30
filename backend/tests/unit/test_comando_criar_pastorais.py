"""Comando criar_pastorais: cria Coroinhas e Acólitos num banco novo, sem duplicar."""

from django.core.management import call_command
from django.test import TestCase

from administrativo.models import Pastoral


class CriarPastoraisTest(TestCase):
    def test_cria_as_pastorais_padrao_sem_duplicar(self):
        call_command("criar_pastorais", verbosity=0)
        call_command("criar_pastorais", verbosity=0)
        self.assertEqual(sorted(Pastoral.objects.values_list("nome", flat=True)), ["Acólitos", "Coroinhas"])

    def test_cria_pastorais_informadas(self):
        call_command("criar_pastorais", "Leitores", verbosity=0)
        self.assertEqual(list(Pastoral.objects.values_list("nome", flat=True)), ["Leitores"])
