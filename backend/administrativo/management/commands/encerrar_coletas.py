from django.core.management.base import BaseCommand

from administrativo.tasks import encerrar_coletas_expiradas


class Command(BaseCommand):
    help = "Encerra coletas que atingiram fim_coleta."

    def handle(self, *args, **options):
        encerrar_coletas_expiradas()
