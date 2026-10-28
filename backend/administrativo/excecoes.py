"""Tratamento de exceções da API."""

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from .models import ConflitoDeVersao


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
            detalhe = resposta.data
        resposta.data = {"detail": str(detalhe), "code": codigo}
    return resposta
