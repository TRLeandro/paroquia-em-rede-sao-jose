"""Endpoints públicos e administrativos de identidade institucional e comunidades."""

import hashlib
import json

from django.db import IntegrityError, transaction
from django.db.models import Count
from django.db.models.deletion import ProtectedError
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils.cache import patch_cache_control
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, viewsets
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .excecoes import conferir_versao
from .instituicao_serializers import (
    ComunidadeEscolhaSerializer,
    ComunidadeSerializer,
    ConfiguracaoInstituicaoSerializer,
    InstituicaoPublicaSerializer,
    LogoUploadSerializer,
)
from .models import Comunidade
from .permissions import PermissaoDaAcao
from .services.acessos import carregar_acessos_requisicao, pode
from .services.instituicao import (
    CAMPOS_IDENTIDADE,
    obter_configuracao,
    obter_ou_criar_bloqueado,
    processar_logo,
)

PERMISSOES_ESCOLHA_COMUNIDADE = (
    "comunidades.consultar",
    "horarios.consultar",
    "missas.consultar",
    "escalas.consultar",
    "calendario.consultar",
    "convocacoes.criar",
    "painel.consultar",
)


def _etag_bate(request, etag: str) -> bool:
    header = request.META.get("HTTP_IF_NONE_MATCH", "")
    if not header:
        return False
    candidatos = [parte.strip() for parte in header.split(",")]
    for candidato in candidatos:
        if candidato == "*":
            return True
        if candidato.startswith("W/"):
            candidato = candidato[2:].strip()
        if candidato.strip('"') == etag:
            return True
    return False


class InstituicaoPublicaView(APIView):
    """GET /api/publico/instituicao/: identidade pública para boot do frontend (sem PII)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "publico"
    http_method_names = ["get", "head", "options"]

    @extend_schema(responses={200: InstituicaoPublicaSerializer})
    def get(self, request):
        dados = InstituicaoPublicaSerializer(obter_configuracao()).data
        canonico = json.dumps(dados, sort_keys=True, ensure_ascii=False).encode("utf-8")
        etag = hashlib.sha256(canonico).hexdigest()
        if _etag_bate(request, etag):
            resposta = HttpResponse(status=304)
            resposta["ETag"] = f'"{etag}"'
            patch_cache_control(resposta, no_cache=True)
            return resposta
        resposta = Response(dados)
        resposta["ETag"] = f'"{etag}"'
        patch_cache_control(resposta, no_cache=True)
        return resposta


class InstituicaoLogoPublicaView(APIView):
    """GET /api/publico/instituicao/logo/: serve o logotipo re-encodado com nosniff e ETag."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "publico"
    http_method_names = ["get", "head", "options"]

    @extend_schema(responses={(200, "image/*"): OpenApiTypes.BINARY})
    def get(self, request):
        cfg = obter_configuracao(incluir_logo_bytes=True)
        if not cfg["tem_logo"]:
            raise NotFound("Logotipo não configurado.")
        etag = cfg["logo_etag"]
        if _etag_bate(request, etag):
            resposta = HttpResponse(status=304)
            resposta["ETag"] = f'"{etag}"'
            resposta["X-Content-Type-Options"] = "nosniff"
            patch_cache_control(resposta, public=True, max_age=300, must_revalidate=True)
            return resposta
        resposta = HttpResponse(cfg["logo_bytes"], content_type=cfg["logo_content_type"])
        resposta["ETag"] = f'"{etag}"'
        resposta["Content-Disposition"] = "inline"
        resposta["X-Content-Type-Options"] = "nosniff"
        patch_cache_control(resposta, public=True, max_age=300, must_revalidate=True)
        return resposta


class ConfiguracaoInstituicaoView(APIView):
    """GET/PATCH /api/configuracoes/instituicao/: consulta e edição administrativa."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: ConfiguracaoInstituicaoSerializer})
    def get(self, request):
        return Response(ConfiguracaoInstituicaoSerializer(obter_configuracao()).data)

    @extend_schema(request=ConfiguracaoInstituicaoSerializer, responses={200: ConfiguracaoInstituicaoSerializer})
    @transaction.atomic
    def patch(self, request):
        dados = request.data or {}
        if "version" not in dados or dados.get("version") in (None, ""):
            raise ValidationError({"version": ["Recarregue o registro antes de salvar."]})
        registro = obter_ou_criar_bloqueado()
        conferir_versao(dados, registro)
        serializer = ConfiguracaoInstituicaoSerializer(data=dados, partial=True)
        serializer.is_valid(raise_exception=True)
        for campo in CAMPOS_IDENTIDADE:
            if campo in serializer.validated_data:
                setattr(registro, campo, serializer.validated_data[campo])
        registro.save()
        return Response(ConfiguracaoInstituicaoSerializer(obter_configuracao()).data)


class ConfiguracaoInstituicaoRestaurarView(APIView):
    """POST /api/configuracoes/instituicao/restaurar/: limpa overrides e volta ao padrão."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(
        request=inline_serializer("RestaurarInstituicao", {"version": serializers.IntegerField(required=False)}),
        responses={200: ConfiguracaoInstituicaoSerializer},
    )
    @transaction.atomic
    def post(self, request):
        registro = obter_ou_criar_bloqueado()
        conferir_versao(request.data or {}, registro)
        for campo in CAMPOS_IDENTIDADE:
            setattr(registro, campo, "")
        registro.logo_bytes = None
        registro.logo_content_type = ""
        registro.logo_etag = ""
        registro.save()
        return Response(ConfiguracaoInstituicaoSerializer(obter_configuracao()).data)


class ConfiguracaoInstituicaoLogoView(APIView):
    """POST/DELETE /api/configuracoes/instituicao/logo/: envia ou remove o logotipo."""

    permission_classes = [PermissaoDaAcao]
    parser_classes = [MultiPartParser]

    @extend_schema(request={"multipart/form-data": LogoUploadSerializer}, responses={200: ConfiguracaoInstituicaoSerializer})
    @transaction.atomic
    def post(self, request):
        serializer = LogoUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados_limpos, content_type, etag = processar_logo(serializer.validated_data["arquivo"])
        registro = obter_ou_criar_bloqueado()
        conferir_versao(request.data or {}, registro)
        registro.logo_bytes = dados_limpos
        registro.logo_content_type = content_type
        registro.logo_etag = etag
        registro.save()
        return Response(ConfiguracaoInstituicaoSerializer(obter_configuracao()).data)

    @extend_schema(responses={200: ConfiguracaoInstituicaoSerializer})
    @transaction.atomic
    def delete(self, request):
        registro = obter_ou_criar_bloqueado()
        registro.logo_bytes = None
        registro.logo_content_type = ""
        registro.logo_etag = ""
        registro.save()
        return Response(ConfiguracaoInstituicaoSerializer(obter_configuracao()).data)


class ComunidadesEscolhaView(APIView):
    """GET /api/comunidades/escolha/: lista mínima de comunidades ativas para seletores operacionais."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: ComunidadeEscolhaSerializer(many=True)})
    def get(self, request):
        carregar_acessos_requisicao(request.user)
        if not any(pode(request.user, codigo) for codigo in PERMISSOES_ESCOLHA_COMUNIDADE):
            raise PermissionDenied("Você não possui permissão para esta ação.")
        comunidades = Comunidade.objects.filter(ativa=True).order_by("nome")
        return Response(ComunidadeEscolhaSerializer(comunidades, many=True).data)


class ComunidadeViewSet(viewsets.ModelViewSet):
    """CRUD administrativo de comunidades/capelas."""

    queryset = Comunidade.objects.annotate(
        total_horarios=Count("horariosemanals", distinct=True),
        total_missas=Count("missas", distinct=True),
    ).order_by("nome")
    serializer_class = ComunidadeSerializer
    permission_classes = [PermissaoDaAcao]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    pagination_class = None

    @transaction.atomic
    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                serializer.save()
        except IntegrityError as exc:
            raise ValidationError({"detail": "Já existe uma comunidade com esse nome ou sigla."}) from exc

    @transaction.atomic
    def perform_update(self, serializer):
        conferir_versao(self.request.data, serializer.instance)
        try:
            with transaction.atomic():
                serializer.save()
        except IntegrityError as exc:
            raise ValidationError({"detail": "Já existe uma comunidade com esse nome ou sigla."}) from exc

    @extend_schema(responses={204: None})
    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        comunidade = get_object_or_404(Comunidade.objects.select_for_update(), pk=kwargs["pk"])
        try:
            with transaction.atomic():
                comunidade.delete()
        except ProtectedError:
            return Response(
                {
                    "detail": "Não é possível excluir uma comunidade vinculada a horários ou missas.",
                    "code": "comunidade_em_uso",
                },
                status=409,
            )
        return Response(status=204)
