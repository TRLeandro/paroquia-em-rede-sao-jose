"""Serialização entre processos e espera progressiva sem armazenar identificadores em claro."""
import hashlib
from contextlib import contextmanager
from datetime import timedelta

from django.db import connection, transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac
from rest_framework.exceptions import Throttled
from rest_framework.throttling import BaseThrottle

from .models import LimiteAutenticacao


@contextmanager
def exclusivo(chave):
    with transaction.atomic():
        # PostgreSQL é o banco suportado. O bloqueio termina junto da transação,
        # inclusive em erro, sem leases que possam expirar durante a operação.
        numero = int.from_bytes(hashlib.sha256(chave.encode()).digest()[:8], "big", signed=True)
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_xact_lock(%s)", [numero])
        yield


def chaves_login(request, identificador):
    return [salted_hmac("limite-login", valor).hexdigest() for valor in (
        "ip:" + BaseThrottle().get_ident(request), "conta:" + identificador.strip().lower(),
    )]


def conferir_limites(chaves):
    agora = timezone.now()
    for chave in sorted(chaves):
        with exclusivo(chave):
            limite = LimiteAutenticacao.objects.filter(chave=chave).first()
            if limite and limite.bloqueado_ate and limite.bloqueado_ate > agora:
                raise Throttled(wait=max(1, (limite.bloqueado_ate - agora).total_seconds()),
                                detail="Muitas tentativas. Aguarde para tentar novamente.")


def registrar_falha(chaves):
    for chave in sorted(chaves):
        with exclusivo(chave):
            limite, _ = LimiteAutenticacao.objects.get_or_create(chave=chave)
            agora = timezone.now()
            if agora - limite.inicio_em >= timedelta(minutes=15):
                limite.inicio_em, limite.falhas = agora, 0
            limite.falhas += 1
            if limite.falhas >= 5:
                limite.bloqueado_ate = agora + timedelta(seconds=min(300, 2 ** min(limite.falhas - 5, 9)))
            limite.save()


def limpar_conta(chaves):
    # Um login válido não apaga o histórico do IP compartilhado.
    with exclusivo(chaves[1]):
        LimiteAutenticacao.objects.filter(chave=chaves[1]).delete()
