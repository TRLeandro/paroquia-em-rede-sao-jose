"""Segundo fator por e-mail no login (Pároco, Coordenador e Administrador).

1. POST /api/auth/login/ com e-mail e senha corretos: em vez dos tokens, devolve
   {"mfa_required": true, "desafio": "...", "email": "d***@gmail.com"} e envia um código de 6 dígitos.
2. POST /api/auth/login/codigo/ {desafio, codigo}: devolve {access, refresh, user}.

O código vale 10 minutos, aceita até 5 tentativas e fica só no cache (hash), nunca no banco.
"""
import hashlib
import hmac
import secrets

from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from .models import Usuario

VALIDADE_SEGUNDOS = 600
MAX_TENTATIVAS = 5


def _hash(codigo):
    return hmac.new(settings.SECRET_KEY.encode(), codigo.encode(), hashlib.sha256).hexdigest()


def _chave(desafio):
    return f"mfa:{desafio}"


def mascarar(email):
    nome, _, dominio = email.partition("@")
    return f"{nome[:1]}***@{dominio}"


def iniciar(usuario):
    codigo = f"{secrets.randbelow(1_000_000):06d}"
    desafio = secrets.token_urlsafe(32)
    cache.set(_chave(desafio), {"usuario": usuario.pk, "hash": _hash(codigo), "tentativas": 0}, VALIDADE_SEGUNDOS)
    send_mail(
        subject="Paróquia em Rede: código de acesso",
        message=(
            f"Olá, {usuario.pessoa.nome_completo}.\n\n"
            f"Seu código para entrar no Paróquia em Rede é: {codigo}\n\n"
            "Ele vale por 10 minutos. Se não foi você que tentou entrar, troque sua senha "
            "e avise a secretaria do Santuário."
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )
    return {"mfa_required": True, "desafio": desafio, "email": mascarar(usuario.email)}


def verificar(desafio, codigo):
    """Devolve o usuário se o código estiver certo; senão levanta AuthenticationFailed."""
    dados = cache.get(_chave(desafio or ""))
    if not dados:
        raise AuthenticationFailed("Código expirado. Entre de novo com e-mail e senha.", code="mfa_expirado")
    if dados["tentativas"] >= MAX_TENTATIVAS:
        cache.delete(_chave(desafio))
        raise AuthenticationFailed("Muitas tentativas. Entre de novo com e-mail e senha.", code="mfa_bloqueado")
    if not hmac.compare_digest(dados["hash"], _hash(str(codigo or "").strip())):
        dados["tentativas"] += 1
        cache.set(_chave(desafio), dados, VALIDADE_SEGUNDOS)
        raise AuthenticationFailed("Código incorreto.", code="mfa_incorreto")
    cache.delete(_chave(desafio))
    usuario = Usuario.objects.select_related("pessoa").filter(pk=dados["usuario"]).first()
    if not usuario or not usuario.is_active:
        raise AuthenticationFailed("Usuário inativo.", code="mfa_inativo")
    return usuario


class CodigoSerializer(serializers.Serializer):
    desafio = serializers.CharField(max_length=100)
    codigo = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "O código tem 6 números."})
