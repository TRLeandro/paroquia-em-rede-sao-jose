"""Cria as pastorais iniciais (Coroinhas e Acólitos) num banco novo.

Pode rodar mais de uma vez: só cria a que ainda não existe e não mexe nas outras.
Outras pastorais podem ser passadas por nome.

Uso:
  python manage.py criar_pastorais                      # Coroinhas e Acólitos
  python manage.py criar_pastorais Leitores "Ministros da Eucaristia"
"""

from django.core.management.base import BaseCommand

from administrativo.models import Pastoral

PADRAO = ("Coroinhas", "Acólitos")


class Command(BaseCommand):
    help = "Cria as pastorais iniciais (Coroinhas e Acólitos) ou as informadas, sem duplicar."

    def add_arguments(self, parser):
        parser.add_argument("nomes", nargs="*", help="Nomes das pastorais (padrão: Coroinhas e Acólitos).")

    def handle(self, *args, **options):
        nomes = [n.strip() for n in options["nomes"] if n.strip()] or list(PADRAO)
        for nome in nomes:
            _, criada = Pastoral.objects.get_or_create(nome=nome)
            if criada:
                self.stdout.write(self.style.SUCCESS(f"Pastoral {nome} criada."))
            else:
                self.stdout.write(f"Pastoral {nome} já existia.")
