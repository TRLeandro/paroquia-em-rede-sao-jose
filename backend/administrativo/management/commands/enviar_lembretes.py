from django.core.management.base import BaseCommand

from administrativo.tasks import enviar_lembretes_24h


class Command(BaseCommand):
    help = "Envia lembretes da véspera."

    def handle(self, *args, **options):
        enviar_lembretes_24h()
