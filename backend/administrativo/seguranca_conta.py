"""Atividade explícita, confirmação recente e gestão dos acessos do próprio titular."""
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .autenticacao import ACCESS_COOKIE, DEVICE_COOKIE, REFRESH_COOKIE, cookie, vinculo
from .mfa import iniciar, verificar
from .models import NavegadorConfiavel, SessaoUsuario, Usuario
from .protecao_login import chaves_login, conferir_limites, registrar_falha


def _recente(momento):
    return bool(momento) and momento + timedelta(seconds=settings.AUTH_CONFIRMACAO_SEGUNDOS) > timezone.now()


def exigir_confirmacao(request, apenas_senha=False):
    sessao = getattr(request, "sessao", None)
    if not sessao:
        return
    if _recente(sessao.confirmada_em):
        return
    if apenas_senha:
        if _recente(sessao.senha_confirmada_em):
            return
        raise PermissionDenied("Confirme sua senha para continuar.", code="confirmacao_senha_necessaria")
    raise PermissionDenied("Confirme sua identidade para continuar.", code="confirmacao_necessaria")


def prazos(sessao):
    return {"inativa_em": min(sessao.expira_em, sessao.atividade_em + timedelta(seconds=settings.AUTH_INATIVIDADE_SEGUNDOS)),
            "expira_em": sessao.expira_em, "agora": timezone.now()}


class AtividadeView(APIView):
    throttle_scope = "sessao"

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response(prazos(request.sessao))

    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        agora = timezone.now()
        limite = agora - timedelta(seconds=settings.AUTH_INATIVIDADE_SEGUNDOS)
        atualizou = SessaoUsuario.objects.filter(pk=request.sessao.pk, revogada_em__isnull=True,
            expira_em__gt=agora, atividade_em__gt=limite).update(atividade_em=agora)
        if not atualizou:
            raise AuthenticationFailed("Sessão encerrada por inatividade.")
        request.sessao.atividade_em = agora
        return Response(prazos(request.sessao))


class ConfirmacaoEntrada(serializers.Serializer):
    password = serializers.CharField(required=False, trim_whitespace=False, max_length=1024)
    desafio = serializers.CharField(required=False, max_length=100)
    codigo = serializers.RegexField(r"^\d{6}$", required=False)
    escopo = serializers.ChoiceField(choices=["acessos"], required=False)


class ConfirmarIdentidadeView(APIView):
    throttle_scope = "login"

    @extend_schema(request=ConfirmacaoEntrada, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        entrada = ConfirmacaoEntrada(data=request.data)
        entrada.is_valid(raise_exception=True)
        dados = entrada.validated_data
        so_senha = dados.get("escopo") == "acessos"
        chaves = chaves_login(request, request.user.email)
        conferir_limites(chaves)
        usuario = Usuario.objects.get(pk=request.user.pk)
        contexto = f"confirmar:{request.sessao.pk}"
        if "desafio" in dados:
            confirmado = verificar(dados["desafio"], dados.get("codigo", ""), contexto)
            if confirmado.pk != usuario.pk:
                raise AuthenticationFailed("Confirmação inválida.")
        else:
            if not usuario.check_password(dados.get("password", "")):
                registrar_falha(chaves)
                raise AuthenticationFailed("Não foi possível confirmar sua identidade.")
            if settings.MFA_EMAIL and not so_senha:
                return Response(iniciar(usuario, contexto))
        # Conferir de novo sob os mesmos bloqueios das alterações de credenciais.
        with transaction.atomic():
            atual = Usuario.objects.select_for_update().get(pk=usuario.pk)
            sessao = SessaoUsuario.objects.select_for_update().get(pk=request.sessao.pk)
            agora = timezone.now()
            if (not atual.is_active or sessao.vinculo != vinculo(atual) or sessao.revogada_em or
                sessao.expira_em <= agora or
                sessao.atividade_em + timedelta(seconds=settings.AUTH_INATIVIDADE_SEGUNDOS) <= agora):
                raise AuthenticationFailed("Sessão encerrada.")
            campo = "senha_confirmada_em" if so_senha else "confirmada_em"
            setattr(sessao, campo, agora)
            sessao.save(update_fields=[campo])
        return Response({"detail": "Identidade confirmada."})


class SegurancaContaView(APIView):
    throttle_scope = "sessao"

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        agora = timezone.now()
        sessoes = SessaoUsuario.objects.filter(usuario=request.user, revogada_em__isnull=True, expira_em__gt=agora,
            atividade_em__gt=agora - timedelta(seconds=settings.AUTH_INATIVIDADE_SEGUNDOS)).order_by("-data_cadastro")
        return Response({"sessoes": [{"id": s.pk, "atual": s.pk == request.sessao.pk,
            "navegador": s.navegador or "Navegador não informado", "criada_em": s.data_cadastro,
            "atividade_em": s.atividade_em, "expira_em": s.expira_em} for s in sessoes],
            "navegadores_confiaveis": NavegadorConfiavel.objects.filter(usuario=request.user, revogado_em__isnull=True,
                expira_em__gt=agora, vinculo=vinculo(request.user)).count()})

    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        exigir_confirmacao(request)
        operacao = request.data.get("operacao")
        agora = timezone.now()
        with transaction.atomic():
            # Serializa também com emissão de sessões/navegadores para esta conta.
            atual = Usuario.objects.select_for_update().get(pk=request.user.pk)
            sessao = SessaoUsuario.objects.select_for_update().get(pk=request.sessao.pk)
            if (not atual.is_active or sessao.vinculo != vinculo(atual) or sessao.revogada_em or
                sessao.expira_em <= agora or
                sessao.atividade_em + timedelta(seconds=settings.AUTH_INATIVIDADE_SEGUNDOS) <= agora):
                raise AuthenticationFailed("Sessão encerrada.")
            request.sessao = sessao
            exigir_confirmacao(request)
            if operacao == "encerrar_outras":
                SessaoUsuario.objects.filter(usuario=request.user, revogada_em__isnull=True).exclude(
                    pk=request.sessao.pk).update(revogada_em=agora)
            elif operacao == "encerrar_sessao":
                identificador = request.data.get("sessao_id")
                if isinstance(identificador, bool) or not isinstance(identificador, int) or identificador < 1:
                    raise serializers.ValidationError("Informe uma sessão válida.")
                alvo = SessaoUsuario.objects.filter(pk=identificador, usuario=request.user)
                if not alvo.exists():
                    raise NotFound("Sessão não encontrada.")
                alvo.update(revogada_em=agora)
            elif operacao == "remover_navegadores":
                NavegadorConfiavel.objects.filter(usuario=request.user, revogado_em__isnull=True).update(revogado_em=agora)
            else:
                raise serializers.ValidationError("Operação inválida.")
        resposta = Response({"detail": "Configuração de segurança atualizada."})
        if operacao == "remover_navegadores":
            cookie(resposta, DEVICE_COOKIE, "", 0, "/api/auth/")
        if operacao == "encerrar_sessao" and identificador == request.sessao.pk:
            cookie(resposta, ACCESS_COOKIE, "", 0)
            cookie(resposta, REFRESH_COOKIE, "", 0, "/api/auth/")
        return resposta
