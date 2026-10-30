"""Anonimiza os membros desligados cujo prazo (PRAZO_ANONIMIZACAO_SEGUNDOS) já venceu.

O Celery Beat roda isso a cada minuto; o comando serve para rodar à mão ou sem o Beat.
"""
from django.core.management.base import BaseCommand

from administrativo.services.anonimizacao import anonimizar_vencidos


class Command(BaseCommand):
    help = "Anonimiza membros desligados com o prazo vencido."

    def handle(self, *args, **opts):
        total = anonimizar_vencidos()
        self.stdout.write(self.style.SUCCESS(f"{total} membro(s) anonimizado(s)."))
