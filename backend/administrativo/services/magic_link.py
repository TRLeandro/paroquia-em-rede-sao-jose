"""Tokens assinados separados por finalidade, sem persistir credenciais."""
from django.core import signing
from django.utils import timezone

from ..models import EscalaMes


class TokenInvalido(Exception):
    pass


class TokenExpirado(Exception):
    pass


def gerar_token(membro, escala):
    return signing.dumps({"membro": membro.pk, "escala_mes": escala.pk, "finalidade": "disponibilidade",
                          "inicio": escala.inicio_coleta.isoformat() if escala.inicio_coleta else None},
                         salt="mvp.disponibilidade", compress=True)


# Validade máxima de cada tipo de link (segundos). None = controlado por outra regra (prazo da coleta, data da missa).
VALIDADE = {"lgpd": 30 * 24 * 3600}


def ler_token(token, finalidade):
    try:
        dados = signing.loads(token, salt=f"mvp.{finalidade}", max_age=VALIDADE.get(finalidade))
        if dados["finalidade"] != finalidade:
            raise TokenInvalido
        return dados
    except (signing.BadSignature, KeyError, TypeError, ValueError):
        raise TokenInvalido from None


def validar_token(token):
    dados = ler_token(token, "disponibilidade")
    try:
        mes = EscalaMes.objects.get(pk=dados["escala_mes"])
    except (EscalaMes.DoesNotExist, KeyError, ValueError, TypeError):
        raise TokenInvalido from None
    inicio = mes.inicio_coleta.isoformat() if mes.inicio_coleta else None
    if dados.get("inicio") != inicio:
        raise TokenInvalido
    if not mes.fim_coleta or timezone.now() >= mes.fim_coleta or mes.status_escala != "EM_COLETA":
        raise TokenExpirado
    return dados["membro"], mes.pk


def gerar_token_ciencia(escalacao):
    return signing.dumps({"membro": escalacao.membro_id, "missa": escalacao.missa_id,
                          "escalacao": escalacao.pk, "finalidade": "ciencia"}, salt="mvp.ciencia", compress=True)


def gerar_token_lgpd(membro):
    return signing.dumps({"membro": membro.pk, "finalidade": "lgpd"}, salt="mvp.lgpd", compress=True)
