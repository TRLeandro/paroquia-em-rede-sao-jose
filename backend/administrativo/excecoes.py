"""Tratamento de exceções da API."""

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from .models import ConflitoDeVersao


def tratar_excecao(exc, context):
    if isinstance(exc, ConflitoDeVersao):
        return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)
    return exception_handler(exc, context)
