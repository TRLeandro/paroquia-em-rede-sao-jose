"""E-mails de senha e avisos de segurança da conta."""

import logging
from ipaddress import ip_address
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.throttling import BaseThrottle

from .services.instituicao import obter_configuracao


def link_definir_senha(usuario):
    uid = urlsafe_base64_encode(force_bytes(usuario.pk))
    token = default_token_generator.make_token(usuario)
    return f"{settings.FRONTEND_URL.rstrip('/')}/definir-senha?uid={uid}&token={token}"


def enviar_recuperacao_de_senha(usuario):
    cfg = obter_configuracao()
    send_mail(
        subject=f"{cfg['sistema_nome']}: recuperação de senha",
        message=(
            f"Olá, {usuario.pessoa.nome_completo}.\n\n"
            "Recebemos um pedido para redefinir a sua senha. Para criar uma nova senha, acesse:\n"
            f"{link_definir_senha(usuario)}\n\n"
            "Se você não fez esse pedido, ignore este e-mail."
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )


def enviar_boas_vindas_usuario(usuario):
    cfg = obter_configuracao()
    send_mail(
        subject=f"{cfg['sistema_nome']}: você agora é usuário",
        message=(
            f"Olá, {usuario.pessoa.nome_completo}.\n\n"
            "Sua conta de acesso foi criada. "
            "Para acessar o sistema, crie a sua senha em:\n"
            f"{link_definir_senha(usuario)}\n"
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )


def enviar_aviso_troca_email(nome, email_anterior):
    cfg = obter_configuracao()
    send_mail(
        subject=f"{cfg['sistema_nome']}: e-mail de acesso alterado",
        message=(
            f"Olá, {nome}.\n\n"
            f"O e-mail de acesso da sua conta no {cfg['sistema_nome']} foi alterado pela gestão de usuários. "
            "Este endereço não recebe mais os códigos de acesso, e as sessões abertas foram encerradas.\n\n"
            f"Se você não reconhece essa alteração, procure a {cfg['secretaria_label']}."
        ),
        from_email=None,
        recipient_list=[email_anterior],
    )


logger = logging.getLogger(__name__)


def _navegador(user_agent):
    """Resumo de uma entrada não confiável, sem reproduzir o cabeçalho no e-mail."""
    for marcador, nome in (("Edg/", "Edge"), ("OPR/", "Opera"), ("Firefox/", "Firefox"),
                           ("FxiOS/", "Firefox"), ("Chrome/", "Chrome"), ("CriOS/", "Chrome"),
                           ("Safari/", "Safari")):
        if marcador in user_agent[:1024]:
            return nome
    return "Não identificado"


def notificar_login(usuario, request):
    """Captura o evento concluído e agenda o aviso após commit, sem impedir o acesso."""
    from .tasks import enviar_aviso_login

    try:
        # Mesma fronteira de confiança do throttling: NUM_PROXIES=0 ignora X-Forwarded-For;
        # em produção o Caddy sobrescreve esse cabeçalho e a API não é pública diretamente.
        ip = str(ip_address(BaseThrottle().get_ident(request)))
    except (ValueError, TypeError):
        ip = "Não disponível"
    dados = {
        "email": usuario.email,
        "ip": ip,
        "navegador": _navegador(request.META.get("HTTP_USER_AGENT", "")),
        "horario": timezone.now().astimezone(ZoneInfo("America/Sao_Paulo")).strftime("%d/%m/%Y às %H:%M:%S"),
    }

    def agendar():
        try:
            enviar_aviso_login.delay(**dados)
        except Exception:
            # Não registrar destinatário, IP, conteúdo nem detalhes do broker/SMTP.
            logger.warning("Não foi possível agendar o aviso de login.")

    transaction.on_commit(agendar)


def enviar_email_aviso_login(email, ip, navegador, horario):
    cfg = obter_configuracao()
    send_mail(
        subject=f"{cfg['sistema_nome']}: novo acesso à sua conta",
        message=(
            f"Um novo acesso à sua conta no {cfg['sistema_nome']} foi concluído.\n\n"
            f"Data e hora: {horario} (horário de Brasília).\n"
            f"Endereço IP: {ip}\n"
            f"Navegador informado: {navegador}\n\n"
            "Se foi você, nenhuma ação é necessária.\n"
            f"Se não reconhece este acesso, abra o {cfg['sistema_nome']} pelo endereço que você já conhece, "
            f"use Esqueci a senha para trocar sua senha e avise a {cfg['secretaria_label']}.\n\n"
            "O navegador é informado pelo dispositivo e pode ser imitado. "
            "O IP pode pertencer a uma rede compartilhada ou VPN; não indica a localização exata.\n"
            "Nunca compartilhe sua senha nem códigos de acesso."
        ),
        from_email=None,
        recipient_list=[email],
    )
