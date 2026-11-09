"""Sessões JWT revogáveis e cookies host-only; credenciais não saem em JSON."""
import logging
import secrets
from contextlib import ExitStack
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import update_last_login
from django.db import transaction
from django.middleware.csrf import get_token
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from .autenticacao import ACCESS_COOKIE, DEVICE_COOKIE, REFRESH_COOKIE, cookie, hash_segredo, validar_sessao, vinculo
from .emails import _navegador, notificar_login
from .mfa import CodigoSerializer, horas_dispositivo, iniciar, verificar
from .models import NavegadorConfiavel, SessaoUsuario, Usuario
from .protecao_login import chaves_login, conferir_limites, exclusivo, limpar_conta, registrar_falha
from .serializers import UsuarioLogadoSerializer


class Publica(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "login"

    def get_authenticate_header(self, request):
        return "Bearer"


class CsrfView(Publica):
    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class CredenciaisSerializer(serializers.Serializer):
    email = serializers.CharField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=1024)


def revogar_apresentada(request):
    for nome, classe in ((REFRESH_COOKIE, RefreshToken), (ACCESS_COOKIE, AccessToken)):
        try:
            token = classe(request.COOKIES.get(nome, ""))
            SessaoUsuario.objects.filter(pk=token.get("sid"), usuario_id=token.get("user_id")).update(revogada_em=timezone.now())
        except TokenError:
            pass


def emitir_sessao(usuario, request, lembrar=False):
    aprovado = vinculo(usuario)
    with transaction.atomic():
        usuario = Usuario.objects.select_for_update().select_related("pessoa").get(pk=usuario.pk)
        if not usuario.is_active or not secrets.compare_digest(aprovado, vinculo(usuario)):
            raise AuthenticationFailed("Conta inativa.")
        revogar_apresentada(request)
        refresh = RefreshToken.for_user(usuario)
        sessao = SessaoUsuario.objects.create(usuario=usuario, vinculo=vinculo(usuario),
            confirmada_em=timezone.now(), navegador=_navegador(request.META.get("HTTP_USER_AGENT", "")),
            expira_em=timezone.now() + settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"], refresh_jti=refresh["jti"])
        refresh["sid"] = sessao.pk
        update_last_login(None, usuario)
        resposta = Response({"user": UsuarioLogadoSerializer(usuario).data})
        cookie(resposta, ACCESS_COOKIE, str(refresh.access_token), settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds())
        cookie(resposta, REFRESH_COOKIE, str(refresh), settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds(), "/api/auth/")
        if lembrar and horas_dispositivo():
            segredo = secrets.token_urlsafe(32)
            NavegadorConfiavel.objects.create(usuario=usuario, segredo_hash=hash_segredo(segredo), vinculo=vinculo(usuario),
                                             expira_em=timezone.now() + timedelta(hours=horas_dispositivo()))
            cookie(resposta, DEVICE_COOKIE, segredo, horas_dispositivo() * 3600, "/api/auth/")
        notificar_login(usuario, request)
        return resposta


class LoginView(Publica):
    @extend_schema(request=CredenciaisSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        s = CredenciaisSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        chaves = chaves_login(request, s.validated_data["email"])
        with ExitStack() as pilha:
            for chave in sorted(chaves):
                pilha.enter_context(exclusivo(chave))
            conferir_limites(chaves)
            usuario = authenticate(request, username=s.validated_data["email"], password=s.validated_data["password"])
            if not usuario or not usuario.is_active:
                registrar_falha(chaves)
            else:
                limpar_conta(chaves)
        if not usuario or not usuario.is_active:
            raise AuthenticationFailed("E-mail ou senha inválidos.")
        # A mesma conta fica bloqueada até terminar login ou emitir o desafio.
        with transaction.atomic():
            atual = Usuario.objects.select_for_update().select_related("pessoa").get(pk=usuario.pk)
            if not atual.is_active or atual.password != usuario.password:
                raise AuthenticationFailed("Entre novamente.")
            segredo = request.COOKIES.get(DEVICE_COOKIE, "")
            lembrado = horas_dispositivo() and NavegadorConfiavel.objects.filter(
                usuario=atual, segredo_hash=hash_segredo(segredo), vinculo=vinculo(atual),
                revogado_em__isnull=True, expira_em__gt=timezone.now(),
                data_cadastro__gt=timezone.now() - timedelta(hours=horas_dispositivo()),
            ).exists()
            if settings.MFA_EMAIL and not lembrado:
                return Response(iniciar(atual))
            return emitir_sessao(atual, request)


class LoginCodigoView(Publica):
    @extend_schema(request=CodigoSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        s = CodigoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        usuario = verificar(s.validated_data["desafio"], s.validated_data["codigo"])
        return emitir_sessao(usuario, request, s.validated_data["lembrar"])


class RefreshView(Publica):
    throttle_scope = "sessao"
    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        try:
            token = RefreshToken(request.COOKIES.get(REFRESH_COOKIE, ""))
        except TokenError:
            raise AuthenticationFailed("Sessão expirada.") from None
        with transaction.atomic():
            sessao = validar_sessao(token)
            sessao = SessaoUsuario.objects.select_for_update().get(pk=sessao.pk)
            if sessao.revogada_em or sessao.expira_em <= timezone.now():
                raise AuthenticationFailed("Sessão encerrada.")
            anterior = (token["jti"] == sessao.refresh_anterior_jti and sessao.renovada_em
                        and timezone.now() - sessao.renovada_em < timedelta(seconds=5))
            if token["jti"] != sessao.refresh_jti and not anterior:
                sessao.revogada_em = timezone.now()
                sessao.save(update_fields=["revogada_em"])
                logging.getLogger(__name__).warning("Reutilização de refresh substituído; sessão revogada.")
                return Response({"detail": "Sessão encerrada. Entre novamente.", "code": "refresh_reutilizado"}, status=401)
            resposta = Response({"detail": "Sessão renovada."})
            if not anterior:
                sessao.refresh_anterior_jti = token["jti"]
                token.set_jti()
                sessao.refresh_jti = token["jti"]
                sessao.renovada_em = timezone.now()
                sessao.save()
                cookie(resposta, REFRESH_COOKIE, str(token), (sessao.expira_em - timezone.now()).total_seconds(), "/api/auth/")
            # Janela curta para requisições simultâneas: não sobrescrever cookie refresh mais novo.
            cookie(resposta, ACCESS_COOKIE, str(token.access_token), settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds())
            return resposta


class LogoutView(Publica):
    throttle_scope = "saida"
    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        revogar_apresentada(request)
        resposta = Response({"detail": "Sessão encerrada."})
        cookie(resposta, ACCESS_COOKIE, "", 0)
        cookie(resposta, REFRESH_COOKIE, "", 0, "/api/auth/")
        return resposta


class RevogarNavegadorView(Publica):
    throttle_scope = "saida"
    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        segredo = request.COOKIES.get(DEVICE_COOKIE, "")
        NavegadorConfiavel.objects.filter(segredo_hash=hash_segredo(segredo)).update(revogado_em=timezone.now())
        resposta = Response({"detail": "Este navegador voltará a pedir o código."})
        cookie(resposta, DEVICE_COOKIE, "", 0, "/api/auth/")
        return resposta
