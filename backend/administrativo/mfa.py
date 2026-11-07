"""Segundo fator por e-mail no login das contas administrativas.

1. POST /api/auth/login/ com e-mail e senha corretos: em vez dos tokens, devolve
   {"mfa_required": true, "desafio": "...", "email": "d***@gmail.com"} e envia um código de 6 dígitos.
2. POST /api/auth/login/codigo/ {desafio, codigo}: devolve {access, refresh, user}.

O código vale 10 minutos, aceita até 5 tentativas e fica só no cache (hash), nunca no banco.

3. POST /api/auth/login/codigo/reenviar/ {desafio}: novo código para o mesmo desafio,
   após 60 segundos do último envio e no máximo 3 reenvios. Invalida o código anterior.
4. Dispositivo confiável: com "lembrar" no passo 2, a resposta traz ``dispositivo``, um
   token assinado que dispensa o código por MFA_DISPOSITIVO_HORAS no mesmo navegador.
   Ele é ligado à senha, ao e-mail e à atividade da conta: trocar senha ou e-mail,
   desativar ou excluir a conta invalida todos os dispositivos lembrados.
"""
import hashlib
import hmac
import secrets

from django.conf import settings
from django.core import signing
from django.core.cache import cache
from django.core.mail import send_mail
from django.utils import timezone
from django.utils.crypto import salted_hmac
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, Throttled

from .models import Usuario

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


def _enviar_codigo(usuario, codigo):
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


def _agora():
    return timezone.now().timestamp()


def iniciar(usuario):
    codigo = f"{secrets.randbelow(1_000_000):06d}"
    desafio = secrets.token_urlsafe(32)
    cache.set(
        _chave(desafio),
        {"usuario": usuario.pk, "hash": _hash(codigo), "tentativas": 0, "enviado_em": _agora(), "reenvios": 0},
        VALIDADE_SEGUNDOS,
    )
    _enviar_codigo(usuario, codigo)
    return {
        "mfa_required": True,
        "desafio": desafio,
        "email": mascarar(usuario.email),
        "reenvio_em_segundos": REENVIO_ESPERA_SEGUNDOS,
        "lembrar_horas": horas_dispositivo(),
    }


def reenviar(desafio):
    """Gera e envia outro código para o mesmo desafio; o anterior deixa de valer."""
    dados = cache.get(_chave(desafio or ""))
    if not dados:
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
    dados.update(hash=_hash(codigo), tentativas=0, enviado_em=_agora(), reenvios=dados.get("reenvios", 0) + 1)
    cache.set(_chave(desafio), dados, VALIDADE_SEGUNDOS)
    _enviar_codigo(usuario, codigo)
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


def emitir_dispositivo(usuario):
    if not horas_dispositivo():
        return None
    return signing.dumps({"u": usuario.pk, "v": _vinculo(usuario)}, salt=SALT_DISPOSITIVO)


def dispositivo_valido(token, usuario):
    horas = horas_dispositivo()
    if not token or not horas or not isinstance(token, str):
        return False
    try:
        dados = signing.loads(token, salt=SALT_DISPOSITIVO, max_age=horas * 3600)
    except signing.BadSignature:
        return False
    return dados.get("u") == usuario.pk and hmac.compare_digest(str(dados.get("v", "")), _vinculo(usuario))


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
    lembrar = serializers.BooleanField(required=False, default=False)


class ReenvioSerializer(serializers.Serializer):
    desafio = serializers.CharField(max_length=100)
