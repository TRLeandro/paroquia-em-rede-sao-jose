"""Envios assíncronos chamados somente depois do commit das operações HTTP."""
import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from .emails import enviar_email_aviso_login
from .models import Escalacao, EscalaMes, LimiteAutenticacao, Membro
from .services import whatsapp
from .services.magic_link import gerar_token, gerar_token_ciencia, gerar_token_lgpd
from .services.mensagens import funcao_de, nome_mes, renderizar
from .services.pdf import gerar_pdf

logger = logging.getLogger(__name__)


@shared_task(ignore_result=True)
def expirar_contadores_login():
    """Retém contadores de falhas por no máximo um dia após a janela usada."""
    LimiteAutenticacao.objects.filter(inicio_em__lt=timezone.now() - timedelta(days=1)).delete()


def enviar(membro, texto):
    telefone = whatsapp.destinatario(membro)
    if telefone and membro.ativo and membro.status_aprovacao == "APROVADO" and membro.data_consentimento_lgpd:
        try:
            whatsapp.get_cliente().enviar(telefone, texto)
        except whatsapp.WhatsAppIndisponivel:
            logger.warning("Envio para o membro %s falhou; seguindo com os demais.", membro.pk)


@shared_task
def enviar_coleta(mes_id):
    mes = EscalaMes.objects.get(pk=mes_id)
    if mes.status_escala != "EM_COLETA" or timezone.now() >= mes.fim_coleta:
        return
    membros = Membro.objects.filter(
        ativo=True, status_aprovacao="APROVADO", data_consentimento_lgpd__isnull=False,
        pastoral__vagas__missa__escala_mes=mes, pastoral__vagas__vagas__gt=0,
    ).select_related("responsavel").distinct()
    for membro in membros:
        token = gerar_token(membro, mes)
        enviar(membro, renderizar(
            "coleta", nome=membro.nome_completo, mes=nome_mes(mes),
            prazo=f"{timezone.localtime(mes.fim_coleta):%d/%m às %H:%M}",
            link=f"{settings.FRONTEND_URL}/d/{token}"))


@shared_task
def enviar_ciencia(escalacao_id):
    e = Escalacao.objects.select_related("membro__responsavel", "missa", "funcao").filter(pk=escalacao_id).first()
    if e and e.missa.data > timezone.now():
        token = gerar_token_ciencia(e)
        quando = timezone.localtime(e.missa.data)
        enviar(e.membro, renderizar(
            "convocacao", nome=e.membro.nome_completo, missa=e.missa.nome, data=f"{quando:%d/%m}",
            hora=f"{quando:%H:%M}", funcao=funcao_de(e), link=f"{settings.FRONTEND_URL}/c/{token}"))


@shared_task
def enviar_pdfs(mes_id):
    mes = EscalaMes.objects.get(pk=mes_id)
    if mes.status_escala != "PUBLICADA":
        return
    membros = Membro.objects.filter(escalacoes__missa__escala_mes=mes, ativo=True, status_aprovacao="APROVADO",
                                    data_consentimento_lgpd__isnull=False).select_related("responsavel").distinct()
    for membro in membros:
        telefone = whatsapp.destinatario(membro)
        if telefone:
            try:
                whatsapp.get_cliente().enviar_documento(telefone, gerar_pdf(mes, membro_id=membro.pk),
                                                       f"escala-{mes.ano}-{mes.mes:02d}.pdf",
                                                       renderizar("escala_pdf", nome=membro.nome_completo,
                                                                  mes=nome_mes(mes)))
            except whatsapp.WhatsAppIndisponivel:
                logger.warning("PDF da escala para o membro %s falhou; seguindo com os demais.", membro.pk)


@shared_task
def enviar_lembretes_24h():
    """Lembrete de quem serve nas próximas 24 horas, uma única vez por escalação.

    Roda a cada 10 minutos. Cada escalação é marcada antes do envio (só um processo
    consegue marcar); se o WhatsApp falhar, a marca é desfeita e a próxima rodada tenta de novo.
    Não depende do horário exato do agendador nem se perde com reinício ou deploy.
    """
    agora = timezone.now()
    pendentes = Escalacao.objects.select_related("membro", "membro__responsavel", "missa", "funcao").filter(
        Q(missa__escala_mes__status_escala="PUBLICADA") | Q(convocacao_direta=True),
        lembrete_enviado_em__isnull=True,
        missa__data__gt=agora, missa__data__lte=agora + timedelta(hours=24),
        membro__ativo=True, membro__status_aprovacao="APROVADO", membro__data_consentimento_lgpd__isnull=False,
    )
    enviados = 0
    for e in pendentes:
        marcou = Escalacao.objects.filter(pk=e.pk, lembrete_enviado_em__isnull=True).update(lembrete_enviado_em=agora)
        if not marcou:
            continue  # outro processo já cuidou desta escalação
        telefone = whatsapp.destinatario(e.membro)
        if not telefone:
            continue
        try:
            quando = timezone.localtime(e.missa.data)
            whatsapp.get_cliente().enviar(telefone, renderizar(
                "lembrete", nome=e.membro.nome_completo, missa=e.missa.nome, data=f"{quando:%d/%m}",
                hora=f"{quando:%H:%M}", funcao=funcao_de(e)))
            enviados += 1
        except whatsapp.WhatsAppIndisponivel:
            Escalacao.objects.filter(pk=e.pk).update(lembrete_enviado_em=None)
            logger.warning("Lembrete da escalação %s falhou; nova tentativa na próxima rodada.", e.pk)
    return enviados


@shared_task
def encerrar_coletas_expiradas():
    with transaction.atomic():
        for mes in EscalaMes.objects.select_for_update().filter(status_escala="EM_COLETA", fim_coleta__lte=timezone.now()):
            mes.status_escala = "EM_MONTAGEM"
            mes.save()


@shared_task
def enviar_link_lgpd(membro_id):
    """Link do termo LGPD. Vai antes do aceite, por isso não passa por ``enviar``."""
    membro = Membro.objects.select_related("responsavel").filter(pk=membro_id).first()
    if not membro or not membro.ativo or membro.status_aprovacao != "APROVADO" or membro.data_consentimento_lgpd:
        return
    telefone = whatsapp.destinatario(membro)
    if not telefone:
        return
    link = f"{settings.FRONTEND_URL.rstrip('/')}/l/{gerar_token_lgpd(membro)}"
    texto = renderizar("lgpd", nome=membro.nome_completo, link=link)
    try:
        whatsapp.get_cliente().enviar(telefone, texto)
    except whatsapp.WhatsAppIndisponivel:
        logger.warning("Link LGPD para o membro %s falhou.", membro.pk)


@shared_task
def anonimizar_vencidos():
    from .services.anonimizacao import anonimizar_vencidos as processar
    total = processar()
    if total:
        logger.info("%s membro(s) desligado(s) anonimizado(s).", total)
    return total


@shared_task
def vigiar_whatsapp():
    if whatsapp.modo_whatsapp() == "manual":
        return "manual"
    from .services.conexao_whatsapp import verificar
    return verificar()["estado"]


@shared_task(ignore_result=True)
def enviar_aviso_login(email, ip, navegador, horario):
    """Aviso de segurança sem tokens; falha de e-mail não invalida login concluído."""
    try:
        enviar_email_aviso_login(email, ip, navegador, horario)
    except Exception:
        logger.warning("Não foi possível enviar o aviso de login.")
