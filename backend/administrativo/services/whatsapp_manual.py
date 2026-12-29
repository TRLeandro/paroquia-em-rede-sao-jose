"""Montagem de links e mensagens para envio manual pelo WhatsApp."""

from urllib.parse import quote

from django.conf import settings
from django.utils import timezone

from . import whatsapp
from .magic_link import gerar_token, gerar_token_lgpd
from .mensagens import nome_mes, renderizar


def montar_wa_url(telefone: str, mensagem: str) -> str:
    digitos = whatsapp.normalizar_telefone(telefone)
    if not digitos:
        return ""
    return f"https://wa.me/{digitos}?text={quote(mensagem, safe='')}"


def _payload_base(membro, link: str, mensagem: str) -> dict:
    menor = whatsapp.e_menor(membro)
    tel = whatsapp.destinatario(membro) or ""
    wa_url = montar_wa_url(tel, mensagem)
    destinatario_nome = membro.responsavel.nome_completo if menor and membro.responsavel else membro.nome_completo
    return {
        "membro_id": membro.pk,
        "nome": membro.nome_completo,
        "pastoral_id": membro.pastoral_id,
        "pastoral_nome": membro.pastoral.nome,
        "menor": menor,
        "destinatario_nome": destinatario_nome,
        "destinatario_telefone": tel,
        "para_responsavel": menor,
        "sem_telefone": not bool(whatsapp.normalizar_telefone(tel)),
        "link": link,
        "mensagem": mensagem,
        "wa_url": wa_url,
    }


def payload_link_coleta(membro, mes, respondeu: bool) -> dict:
    link = f"{settings.FRONTEND_URL.rstrip('/')}/d/{gerar_token(membro, mes)}"
    prazo = f"{timezone.localtime(mes.fim_coleta):%d/%m às %H:%M}"
    mensagem = renderizar("coleta", nome=membro.nome_completo, mes=nome_mes(mes), prazo=prazo, link=link)
    return {**_payload_base(membro, link, mensagem), "respondeu": bool(respondeu)}


def payload_link_lgpd(membro) -> dict:
    link = f"{settings.FRONTEND_URL.rstrip('/')}/l/{gerar_token_lgpd(membro)}"
    mensagem = renderizar("lgpd", nome=membro.nome_completo, link=link)
    return _payload_base(membro, link, mensagem)
