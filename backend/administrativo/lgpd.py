"""Aceite do termo de consentimento LGPD.

Membro (ou o responsável, se menor) aceita pelo link enviado no WhatsApp.
Pároco e Coordenador aceitam no primeiro acesso. O Administrador é isento.
Sem aceite, o membro não entra em coleta, escala nem convocação.
"""

from django.core.cache import caches
from django.db import DatabaseError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.cache import patch_cache_control
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Membro, Pessoa, StatusAprovacao
from .permissions import PermissaoDaAcao
from .services.acessos import exigir, filtrar
from .services.anonimizacao import anonimizar
from .services.magic_link import TokenInvalido, ler_token
from .services.whatsapp_manual import payload_link_lgpd
from .utils import calcular_idade

TERMO_URL = "/termos/termo-lgpd-v2.pdf"


def precisa_aceitar(usuario):
    return not usuario.raiz and usuario.pessoa.data_consentimento_lgpd is None


def registrar_aceite(pessoa):
    agora = timezone.now()
    Pessoa.objects.filter(pk=pessoa.pk).update(data_consentimento_lgpd=agora)
    return agora


def agendar_link(membro):
    """Envia o link de aceite após o commit, se o membro estiver apto a recebê-lo."""
    if membro.ativo and membro.status_aprovacao == StatusAprovacao.APROVADO and not membro.data_consentimento_lgpd:
        from . import tasks

        transaction.on_commit(lambda: tasks.enviar_link_lgpd.delay(membro.pk))


class AceiteSerializer(serializers.Serializer):
    aceito = serializers.BooleanField()

    def validate_aceito(self, valor):
        if not valor:
            raise ValidationError("Marque a caixa de aceite para continuar.")
        return valor


class LgpdPublicaView(APIView):
    """GET/POST /api/publico/lgpd/<token>/"""

    throttle_scope = "publico"

    permission_classes = [AllowAny]
    authentication_classes = []

    def membro(self, token):
        try:
            dados = ler_token(token, "lgpd")
            membro = (
                Membro.objects.select_related("responsavel")
                .filter(pk=dados["membro"], ativo=True, status_aprovacao=StatusAprovacao.APROVADO)
                .first()
            )
        except (TokenInvalido, KeyError, TypeError, ValueError):
            membro = None
        if not membro:
            raise NotFound({"detail": "Link inválido.", "code": "link_invalido"})
        return membro

    def resposta(self, m):
        menor = calcular_idade(m.data_nascimento) < 18
        return Response(
            {
                "membro_nome": m.nome_completo,
                "menor": menor,
                "responsavel_nome": m.responsavel.nome_completo if menor and m.responsavel else None,
                "aceito_em": m.data_consentimento_lgpd,
                "termo_url": TERMO_URL,
            }
        )

    @extend_schema(responses={200: inline_serializer("LgpdPublico", {"membro_nome": serializers.CharField()})})
    def get(self, request, token):
        return self.resposta(self.membro(token))

    @extend_schema(request=AceiteSerializer, responses={200: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request, token):
        m = self.membro(token)
        AceiteSerializer(data=request.data).is_valid(raise_exception=True)
        if not m.data_consentimento_lgpd:
            m.data_consentimento_lgpd = registrar_aceite(m)
            if m.responsavel_id and calcular_idade(m.data_nascimento) < 18:
                registrar_aceite(m.responsavel)
        return self.resposta(m)


class AceiteUsuarioView(APIView):
    """POST /api/auth/aceitar-lgpd/: aceite do Pároco e do Coordenador no primeiro acesso."""

    permission_classes = [IsAuthenticated]

    @extend_schema(request=AceiteSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        if request.user.raiz:
            raise ValidationError("A raiz é isenta; sua Pessoa é mantida pelo terminal.")
        AceiteSerializer(data=request.data).is_valid(raise_exception=True)
        pessoa = request.user.pessoa
        if not pessoa.data_consentimento_lgpd:
            pessoa.data_consentimento_lgpd = registrar_aceite(pessoa)
        return Response({"aceito_em": pessoa.data_consentimento_lgpd, "termo_url": TERMO_URL})


class ReenviarLinkLgpdView(APIView):
    """POST /api/membros/<pk>/reenviar-lgpd/: reenvia o link de aceite pelo WhatsApp."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(request=None, responses={200: OpenApiTypes.OBJECT})
    def post(self, request, pk):
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        if membro.data_consentimento_lgpd:
            raise ValidationError({"detail": "Este membro já aceitou o termo."})
        if not (membro.ativo and membro.status_aprovacao == StatusAprovacao.APROVADO):
            raise ValidationError({"detail": "Somente membros aprovados e ativos recebem o link."})
        agendar_link(membro)
        return Response({"status": "agendado"})


def _link_lgpd_serializer(nome="LinkLgpdMembro", many=False):
    return inline_serializer(nome, {
        "membro_id": serializers.IntegerField(),
        "nome": serializers.CharField(),
        "pastoral_id": serializers.IntegerField(),
        "pastoral_nome": serializers.CharField(),
        "menor": serializers.BooleanField(),
        "destinatario_nome": serializers.CharField(),
        "destinatario_telefone": serializers.CharField(allow_blank=True),
        "para_responsavel": serializers.BooleanField(),
        "sem_telefone": serializers.BooleanField(),
        "link": serializers.CharField(),
        "mensagem": serializers.CharField(),
        "wa_url": serializers.CharField(allow_blank=True),
    }, many=many)


class LinksLgpdView(APIView):
    """GET /api/membros/links-lgpd/: lista links LGPD pendentes para envio manual."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(
        parameters=[OpenApiParameter("pastoral", OpenApiTypes.INT, location=OpenApiParameter.QUERY, required=False)],
        responses={200: _link_lgpd_serializer("LinkLgpdMembroLista", many=True)},
    )
    def get(self, request):
        pastoral_param = request.query_params.get("pastoral")
        pastoral_id = None
        if pastoral_param is not None and pastoral_param != "":
            if not (pastoral_param.isascii() and pastoral_param.isdigit()) or int(pastoral_param) < 1:
                raise ValidationError({"pastoral": "Pastoral inválida."})
            pastoral_id = int(pastoral_param)
            exigir(request.user, "lgpd.reenviar", pastoral_id)
        qs = (
            Membro.objects.filter(
                ativo=True,
                status_aprovacao=StatusAprovacao.APROVADO,
                data_consentimento_lgpd__isnull=True,
                anonimizado=False,
            )
            .select_related("pastoral", "responsavel")
            .order_by("nome_completo")
        )
        qs = filtrar(qs, request.user, "lgpd.reenviar", campo="pastoral_id", pastoral_id=pastoral_id)
        response = Response([payload_link_lgpd(m) for m in qs])
        patch_cache_control(response, no_store=True, private=True)
        return response


class LinkLgpdMembroView(APIView):
    """GET /api/membros/<pk>/link-lgpd/: link LGPD individual para envio manual."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: _link_lgpd_serializer("LinkLgpdMembro")})
    def get(self, request, pk):
        membro = get_object_or_404(Membro.objects.select_related("pastoral", "responsavel"), pk=pk)
        self.check_object_permissions(request, membro)
        if membro.data_consentimento_lgpd:
            raise ValidationError({"detail": "Este membro já aceitou o termo."})
        if not (membro.ativo and membro.status_aprovacao == StatusAprovacao.APROVADO and not membro.anonimizado):
            raise ValidationError({"detail": "Somente membros aprovados e ativos recebem o link."})
        response = Response(payload_link_lgpd(membro))
        patch_cache_control(response, no_store=True, private=True)
        return response


class ReativarMembroView(APIView):
    """PATCH /api/membros/<pk>/reativar/: desfaz a desativação ou cancela o desligamento agendado."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(request=None, responses={200: OpenApiTypes.OBJECT})
    @transaction.atomic
    def patch(self, request, pk):
        # Trava a linha: a rotina de anonimização espera esta reativação terminar e confere de novo.
        membro = get_object_or_404(Membro.objects.select_for_update(), pk=pk)
        self.check_object_permissions(request, membro)
        if membro.anonimizado:
            raise ValidationError({"detail": "Os dados deste membro já foram anonimizados; não é possível reativar."})
        if membro.ativo:
            raise ValidationError({"detail": "Este membro já está ativo."})
        membro.ativo = True
        membro.anonimizar_em = None
        membro.save(update_fields=["ativo", "anonimizar_em", "data_atualizacao"])
        return Response({"id": membro.pk, "ativo": True, "anonimizar_em": None})


class RevogarConsentimentoView(APIView):
    """POST /api/membros/<pk>/revogar-consentimento/ {confirmacao: <nome completo>}.

    Só o Administrador, a pedido do titular pela secretaria. Anonimiza na hora.
    """

    permission_classes = [PermissaoDaAcao]

    @extend_schema(request=None, responses={200: OpenApiTypes.OBJECT})
    def post(self, request, pk):
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        if membro.anonimizado:
            raise ValidationError({"detail": "Este membro já foi anonimizado."})
        confirmacao = str((request.data or {}).get("confirmacao", "")).strip().casefold()
        if confirmacao != membro.nome_completo.strip().casefold():
            raise ValidationError({"detail": "Digite o nome completo do membro para confirmar."})
        membro = anonimizar(membro)
        return Response({"id": membro.pk, "ativo": False, "anonimizado": True, "nome": membro.nome_completo})


class HealthThrottle(ScopedRateThrottle):
    # Independente do Redis: a rota precisa responder mesmo se o cache cair.
    cache = caches["health"]

    def get_cache_key(self, request, view):
        if request.META.get("REMOTE_ADDR") in ("127.0.0.1", "::1"):
            return None
        return super().get_cache_key(request, view)


class HealthView(APIView):
    """Saúde API/PostgreSQL; acesso externo protegido pelo Caddy, interno pelo Docker."""

    permission_classes = [AllowAny]
    authentication_classes = []
    renderer_classes = [JSONRenderer]
    http_method_names = ["get", "head"]
    throttle_classes = [HealthThrottle]
    throttle_scope = "health"

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        patch_cache_control(response, no_store=True, private=True)
        return response

    @extend_schema(responses={200: OpenApiTypes.OBJECT, 503: OpenApiTypes.OBJECT})
    def get(self, request):
        from django.db import connection

        try:
            with transaction.atomic(), connection.cursor() as c:
                c.execute("SET LOCAL statement_timeout = '2s'")
                c.execute("SELECT 1")
        except DatabaseError:
            return Response(
                {"detail": "Serviço temporariamente indisponível.", "code": "servico_indisponivel"}, status=503,
            )
        return Response({"status": "ok"})
