"""Vigia da conexão com o WhatsApp (Evolution API).

O estado fica no cache (Redis em produção) para todos os processos verem o mesmo.
Quando a conexão cai ou volta, os Administradores recebem um e-mail (uma vez por mudança):
não dá para avisar pelo WhatsApp que o WhatsApp caiu.
"""
import logging

from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail
from django.utils import timezone

from ..models import Usuario
from . import whatsapp
from .instituicao import obter_configuracao

logger = logging.getLogger(__name__)
CHAVE = "whatsapp:conexao"


def estado_atual():
    dados = cache.get(CHAVE)
    if dados is None:
        return None
    modo = whatsapp.modo_whatsapp()
    if dados.get("modo") != modo:
        return None
    return {**dados, "modo": modo}


def _avisar_admins(conectado):
    emails = [u.email for u in Usuario.objects.filter(conta_ativa=True).select_related("pessoa")
              if u.pode("whatsapp.reconectar")]
    if not emails:
        return
    painel = settings.FRONTEND_URL.rstrip("/")
    sistema = obter_configuracao()["sistema_nome"]
    if conectado:
        assunto = f"{sistema}: WhatsApp reconectado"
        texto = "O WhatsApp do sistema voltou a funcionar. Os avisos voltaram a ser enviados normalmente."
    else:
        assunto = f"{sistema}: WhatsApp desconectado"
        texto = ("O WhatsApp do sistema está desconectado e os avisos (coleta, escala, convocações e lembretes) "
                 "não estão sendo enviados.\n\n"
                 f"Para reconectar: entre em {painel} como Administrador, abra o sino de notificações, "
                 "clique em \"WhatsApp desconectado\" e leia o QR Code com o celular do sistema.")
    try:
        send_mail(assunto, texto, None, emails)
    except Exception:  # noqa: BLE001 - falha de e-mail não pode derrubar o vigia
        logger.exception("Não foi possível enviar o aviso de conexão do WhatsApp.")


def verificar():
    """Consulta a Evolution, guarda o estado e avisa os Administradores se mudou."""
    modo = whatsapp.modo_whatsapp()
    agora = timezone.now()
    anterior = cache.get(CHAVE)
    if modo == "manual":
        mudou = anterior is None or anterior.get("modo") != modo or anterior.get("estado") != "manual"
        desde = agora if mudou else anterior["desde"]
        dados = {"estado": "manual", "conectado": True, "modo": modo, "desde": desde, "verificado_em": agora}
        cache.set(CHAVE, dados, None)
        return dados
    try:
        estado = whatsapp.get_cliente().estado()
    except whatsapp.WhatsAppIndisponivel:
        estado = "inacessivel"
    conectado = estado == "open"
    mudou = anterior is None or anterior["conectado"] != conectado
    desde = agora if mudou else anterior["desde"]
    if mudou and (anterior is not None or not conectado):
        _avisar_admins(conectado)
    dados = {"estado": estado, "conectado": conectado, "modo": modo, "desde": desde, "verificado_em": agora}
    cache.set(CHAVE, dados, None)
    return dados
