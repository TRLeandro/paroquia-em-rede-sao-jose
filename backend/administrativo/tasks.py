"""Envios assíncronos chamados somente depois do commit das operações HTTP."""
import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import Escalacao, EscalaMes, Membro
from .services import whatsapp
from .services.magic_link import gerar_token, gerar_token_ciencia
from .services.pdf import gerar_pdf

logger = logging.getLogger(__name__)


def enviar(membro, texto):
    telefone = whatsapp.destinatario(membro)
    if telefone and membro.ativo and membro.status_aprovacao == "APROVADO":
        try:
            whatsapp.get_cliente().enviar(telefone, texto)
        except whatsapp.WhatsAppIndisponivel:
            logger.warning("Envio para o membro %s falhou; seguindo com os demais.", membro.pk)


@shared_task
def enviar_coleta(mes_id):
    mes = EscalaMes.objects.get(pk=mes_id)
    if mes.status_escala != "EM_COLETA" or timezone.now() >= mes.fim_coleta:
        return
    membros = Membro.objects.filter(ativo=True, status_aprovacao="APROVADO",
                                    pastoral__vagas__missa__escala_mes=mes, pastoral__vagas__vagas__gt=0).distinct()
    for membro in membros:
        token = gerar_token(membro, mes)
        enviar(membro, f"Informe sua disponibilidade: {settings.FRONTEND_URL}/d/{token}")


@shared_task
def enviar_ciencia(escalacao_id):
    e = Escalacao.objects.select_related("membro", "missa").filter(pk=escalacao_id).first()
    if e and e.missa.data > timezone.now():
        token = gerar_token_ciencia(e)
        enviar(e.membro, f"Convocação: {e.missa.nome}. Confirme ciência: {settings.FRONTEND_URL}/c/{token}")


@shared_task
def enviar_pdfs(mes_id):
    mes = EscalaMes.objects.get(pk=mes_id)
    if mes.status_escala != "PUBLICADA":
        return
    membros = Membro.objects.filter(escalacoes__missa__escala_mes=mes, ativo=True, status_aprovacao="APROVADO").distinct()
    for membro in membros:
        telefone = whatsapp.destinatario(membro)
        if telefone:
            try:
                whatsapp.get_cliente().enviar_documento(telefone, gerar_pdf(mes, membro_id=membro.pk),
                                                       f"escala-{mes.ano}-{mes.mes:02d}.pdf", "Sua escala do mês")
            except whatsapp.WhatsAppIndisponivel:
                logger.warning("PDF da escala para o membro %s falhou; seguindo com os demais.", membro.pk)


@shared_task
def enviar_lembretes_24h():
    # Beat roda de hora em hora: janela sem sobreposição na véspera.
    agora = timezone.now()
    escalacoes = Escalacao.objects.select_related("membro", "missa").filter(
        missa__escala_mes__status_escala="PUBLICADA", missa__data__gte=agora + timedelta(hours=24),
        missa__data__lt=agora + timedelta(hours=25), membro__ativo=True, membro__status_aprovacao="APROVADO")
    for e in escalacoes:
        enviar(e.membro, f"Lembrete: {e.missa.nome}, {timezone.localtime(e.missa.data):%d/%m às %H:%M}.")


@shared_task
def encerrar_coletas_expiradas():
    with transaction.atomic():
        for mes in EscalaMes.objects.select_for_update().filter(status_escala="EM_COLETA", fim_coleta__lte=timezone.now()):
            mes.status_escala = "EM_MONTAGEM"
            mes.save()
