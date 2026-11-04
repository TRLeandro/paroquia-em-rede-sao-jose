"""Tratamento de exceções da API."""

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

from .models import ConflitoDeVersao


def conferir_versao(dados, objeto):
    """Recusa a gravação (409) quando o cliente editou a partir de uma versão desatualizada.

    O bloqueio otimista do modelo só pega gravações simultâneas no servidor; com ``version``
    no corpo, também pega quem editou numa tela aberta antes da alteração de outra pessoa.
    O campo é opcional para não quebrar clientes que ainda não o enviam.
    """
    versao = dados.get("version") if hasattr(dados, "get") else None
    if versao is None or versao == "":
        return
    if isinstance(versao, bool):
        raise ValidationError({"version": ["Versão inválida."]})
    try:
        versao = int(versao)
    except (TypeError, ValueError):
        raise ValidationError({"version": ["Versão inválida."]}) from None
    if versao != objeto.version:
        raise ConflitoDeVersao("Este registro foi alterado por outra pessoa. Recarregue a página e tente de novo.")


def tratar_excecao(exc, context):
    if isinstance(exc, ConflitoDeVersao):
        return Response({"detail": str(exc), "code": "conflito_versao"}, status=status.HTTP_409_CONFLICT)
    resposta = exception_handler(exc, context)
    if resposta is not None:
        codigo = getattr(exc, "default_code", "erro")
        if isinstance(resposta.data, dict) and "detail" in resposta.data:
            detalhe = resposta.data["detail"]
            codigo = getattr(detalhe, "code", codigo)
        else:
            # Erros por campo ({"password": ["..."]}) viram texto legível para a tela,
            # e os campos continuam disponíveis em "campos".
            campos = resposta.data
            resposta.data = {"detail": _mensagens(campos), "code": codigo, "campos": campos}
            return resposta
        resposta.data = {"detail": str(detalhe), "code": codigo}
    return resposta


def _mensagens(dados):
    """Junta as mensagens de erro (dict/list aninhados) num texto só, sem repr do Python."""
    if isinstance(dados, dict):
        partes = [_mensagens(v) for v in dados.values()]
    elif isinstance(dados, (list, tuple)):
        partes = [_mensagens(v) for v in dados]
    else:
        return str(dados)
    return " ".join(p for p in partes if p)
