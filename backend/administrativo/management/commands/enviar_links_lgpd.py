"""Envia o link de aceite do termo LGPD a todos os membros aprovados e ativos que ainda não aceitaram.

Uso:
    python manage.py enviar_links_lgpd            # envia
    python manage.py enviar_links_lgpd --simular  # só lista quem receberia
    python manage.py enviar_links_lgpd --pastoral Coroinhas
"""
import time

from django.core.management.base import BaseCommand

from administrativo.models import Membro
from administrativo.services import whatsapp
from administrativo.tasks import enviar_link_lgpd


class Command(BaseCommand):
    help = "Envia por WhatsApp o link do termo LGPD aos membros que ainda não aceitaram."

    def add_arguments(self, parser):
        parser.add_argument("--simular", action="store_true", help="Só lista, sem enviar.")
        parser.add_argument("--pastoral", help="Nome da pastoral (opcional).")
        parser.add_argument("--intervalo", type=float, default=3.0,
                            help="Segundos entre envios, para não bloquear o número (padrão 3).")

    def handle(self, *args, simular=False, pastoral=None, intervalo=3.0, **opts):
        membros = Membro.objects.filter(ativo=True, status_aprovacao="APROVADO", data_consentimento_lgpd__isnull=True)
        if pastoral:
            membros = membros.filter(pastoral__nome__iexact=pastoral)
        membros = membros.select_related("pastoral", "responsavel").order_by("pastoral__nome", "nome_completo")

        enviados = sem_telefone = 0
        for m in membros:
            if not whatsapp.destinatario(m):
                sem_telefone += 1
                self.stdout.write(self.style.WARNING(f"  sem telefone: {m.nome_completo} ({m.pastoral})"))
                continue
            if simular:
                self.stdout.write(f"  receberia: {m.nome_completo} ({m.pastoral})")
            else:
                enviar_link_lgpd(m.pk)
                self.stdout.write(f"  enviado: {m.nome_completo} ({m.pastoral})")
                time.sleep(intervalo)
            enviados += 1

        verbo = "receberiam" if simular else "receberam"
        self.stdout.write(self.style.SUCCESS(f"{enviados} membro(s) {verbo} o link; {sem_telefone} sem telefone."))
