"""Segundo fator por e-mail: desafio vinculado à credencial e consumo exclusivo pelo cache."""
import hashlib
import hmac
import math
import secrets
from functools import wraps

from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail
from django.utils import timezone
from django.utils.crypto import salted_hmac
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, Throttled

from .models import Usuario
from .protecao_login import exclusivo
from .services.instituicao import configuracao_padrao, obter_configuracao

VALIDADE_SEGUNDOS = 600
MAX_TENTATIVAS = 5
REENVIO_ESPERA_SEGUNDOS = 60
MAX_REENVIOS = 3
SALT_DISPOSITIVO = "mfa-dispositivo-v1"


def _hash(codigo):
    return hmac.new(settings.SECRET_KEY.encode(), codigo.encode(), hashlib.sha256).hexdigest()


def _chave(desafio):
    return f"mfa:{desafio}"


def mascarar(email):
    nome, _, dominio = email.partition("@")
    return f"{nome[:1]}***@{dominio}"


def _enviar_codigo(usuario, codigo, cfg=None):
    cfg = cfg or configuracao_padrao()
    send_mail(
        subject=f"{cfg['sistema_nome']}: código de acesso",
        message=(
            f"Seu código de acesso ao {cfg['sistema_nome']}:\n\n{codigo}\n\n"
            f"Olá, {usuario.pessoa.nome_completo}.\n\n"
            "Ele vale por 10 minutos. Se não foi você que tentou entrar, troque sua senha "
            f"e avise a {cfg['secretaria_label']}."
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )


def _agora():
    return timezone.now().timestamp()


def iniciar(usuario, contexto="login"):
    codigo = f"{secrets.randbelow(1_000_000):06d}"
    desafio = secrets.token_urlsafe(32)
    cache.set(
        _chave(desafio),
        {"usuario": usuario.pk, "contexto": contexto, "vinculo": _vinculo(usuario), "hash": _hash(codigo),
         "tentativas": 0, "enviado_em": _agora(), "expira_em": _agora() + VALIDADE_SEGUNDOS, "reenvios": 0},
        VALIDADE_SEGUNDOS,
    )
    _enviar_codigo(usuario, codigo, cfg=obter_configuracao())
    return {
        "mfa_required": True,
        "desafio": desafio,
        "email": mascarar(usuario.email),
        "reenvio_em_segundos": REENVIO_ESPERA_SEGUNDOS,
        "lembrar_horas": horas_dispositivo(),
    }


def serializado(funcao):
    @wraps(funcao)
    def executar(desafio, *args):
        with exclusivo("mfa:" + str(desafio)):
            return funcao(desafio, *args)
    return executar


@serializado
def reenviar(desafio):
    """Gera e envia outro código para o mesmo desafio; o anterior deixa de valer."""
    dados = cache.get(_chave(desafio or ""))
    if not dados or dados.get("expira_em", 0) <= _agora():
        raise AuthenticationFailed("Código expirado. Entre de novo com e-mail e senha.", code="mfa_expirado")
    if dados.get("reenvios", 0) >= MAX_REENVIOS:
        raise AuthenticationFailed(
            "Limite de reenvios atingido. Entre de novo com e-mail e senha.", code="mfa_reenvio_limite"
        )
    espera = int(dados.get("enviado_em", 0) + REENVIO_ESPERA_SEGUNDOS - _agora())
    if espera > 0:
        raise Throttled(wait=espera, detail=f"Aguarde {espera} segundos para pedir outro código.")
    usuario = Usuario.objects.select_related("pessoa").filter(pk=dados["usuario"]).first()
    if not usuario or not usuario.is_active:
        cache.delete(_chave(desafio))
        raise AuthenticationFailed("Usuário inativo.", code="mfa_inativo")
    codigo = f"{secrets.randbelow(1_000_000):06d}"
    dados.update(hash=_hash(codigo), tentativas=0, enviado_em=_agora(), expira_em=_agora() + VALIDADE_SEGUNDOS,
                 reenvios=dados.get("reenvios", 0) + 1)
    cache.set(_chave(desafio), dados, VALIDADE_SEGUNDOS)
    _enviar_codigo(usuario, codigo, cfg=obter_configuracao())
    return {
        "detail": "Enviamos um novo código.",
        "email": mascarar(usuario.email),
        "reenvio_em_segundos": REENVIO_ESPERA_SEGUNDOS,
        "reenvios_restantes": MAX_REENVIOS - dados["reenvios"],
    }


def horas_dispositivo():
    return max(0, int(getattr(settings, "MFA_DISPOSITIVO_HORAS", 0)))


def _vinculo(usuario):
    """Muda quando senha, e-mail ou atividade mudam, invalidando dispositivos lembrados."""
    base = f"{usuario.pk}:{usuario.password}:{usuario.email.lower()}:{usuario.conta_ativa}"
    return salted_hmac(SALT_DISPOSITIVO, base).hexdigest()


@serializado
def verificar(desafio, codigo, contexto="login"):
    return _verificar(desafio, codigo, contexto)


def _verificar(desafio, codigo, contexto="login"):
    """Devolve o usuário se o código estiver certo; senão levanta AuthenticationFailed."""
    dados = cache.get(_chave(desafio or ""))
    if not dados or dados.get("expira_em", 0) <= _agora():
        raise AuthenticationFailed("Código expirado. Entre de novo com e-mail e senha.", code="mfa_expirado")
    if dados.get("contexto", "login") != contexto:
        raise AuthenticationFailed("Código inválido para esta operação.", code="mfa_contexto")
    if dados["tentativas"] >= MAX_TENTATIVAS:
        cache.delete(_chave(desafio))
        raise AuthenticationFailed("Muitas tentativas. Entre de novo com e-mail e senha.", code="mfa_bloqueado")
    if not hmac.compare_digest(dados["hash"], _hash(str(codigo or "").strip())):
        dados["tentativas"] += 1
        cache.set(_chave(desafio), dados, max(1, math.ceil(dados["expira_em"] - _agora())))
        raise AuthenticationFailed("Código incorreto.", code="mfa_incorreto")
    cache.delete(_chave(desafio))
    usuario = Usuario.objects.select_related("pessoa").filter(pk=dados["usuario"]).first()
    if not usuario or not usuario.is_active:
        raise AuthenticationFailed("Usuário inativo.", code="mfa_inativo")
    if not hmac.compare_digest(dados.get("vinculo", ""), _vinculo(usuario)):
        raise AuthenticationFailed("A conta mudou. Entre novamente.", code="mfa_expirado")
    return usuario


class CodigoSerializer(serializers.Serializer):
    desafio = serializers.CharField(max_length=100)
    codigo = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "O código tem 6 números."})
    lembrar = serializers.BooleanField(required=False, default=False)


class ReenvioSerializer(serializers.Serializer):
    desafio = serializers.CharField(max_length=100)
