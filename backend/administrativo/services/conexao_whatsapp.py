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

from ..models import Perfil, Usuario
from . import whatsapp

logger = logging.getLogger(__name__)
CHAVE = "whatsapp:conexao"


def estado_atual():
    return cache.get(CHAVE)


def _avisar_admins(conectado):
    emails = list(Usuario.objects.filter(perfis__contains=[Perfil.ADMINISTRADOR], pessoa__ativo=True)
                  .values_list("email", flat=True))
    if not emails:
        return
    painel = settings.FRONTEND_URL.rstrip("/")
    if conectado:
        assunto = "Paróquia em Rede: WhatsApp reconectado"
        texto = "O WhatsApp do sistema voltou a funcionar. Os avisos voltaram a ser enviados normalmente."
    else:
        assunto = "Paróquia em Rede: WhatsApp desconectado"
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
    try:
        estado = whatsapp.get_cliente().estado()
    except whatsapp.WhatsAppIndisponivel:
        estado = "inacessivel"
    conectado = estado == "open"
    agora = timezone.now()
    anterior = cache.get(CHAVE)
    mudou = anterior is None or anterior["conectado"] != conectado
    desde = agora if mudou else anterior["desde"]
    if mudou and (anterior is not None or not conectado):
        _avisar_admins(conectado)
    dados = {"estado": estado, "conectado": conectado, "desde": desde, "verificado_em": agora}
    cache.set(CHAVE, dados, None)
    return dados
