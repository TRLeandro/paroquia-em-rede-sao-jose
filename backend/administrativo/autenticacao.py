"""Sessões JWT revogáveis e cookies host-only; credenciais não saem em JSON."""
import hashlib
import hmac
from datetime import timedelta

from django.conf import settings
from django.http import JsonResponse
from django.middleware.csrf import CsrfViewMiddleware
from django.utils import timezone
from django.utils.cache import patch_cache_control
from django.utils.crypto import salted_hmac
from drf_spectacular.extensions import OpenApiAuthenticationExtension
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import SessaoUsuario

ACCESS_COOKIE = "paroquia_access"
REFRESH_COOKIE = "paroquia_refresh"
DEVICE_COOKIE = "paroquia_navegador"


def vinculo(usuario):
    return salted_hmac("sessao-v2", f"{usuario.password}:{usuario.email}:{usuario.conta_ativa}").hexdigest()


def hash_segredo(valor):
    return hashlib.sha256(valor.encode()).hexdigest()


def cookie(resposta, nome, valor, segundos, path="/api/"):
    resposta.set_cookie(nome, valor, max_age=max(0, int(segundos)), httponly=True,
                        secure=settings.AUTH_COOKIE_SECURE, samesite="Lax", path=path)


def validar_sessao(token):
    sessao = SessaoUsuario.objects.select_related("usuario__pessoa").filter(
        pk=token.get("sid"), usuario_id=token.get("user_id"), revogada_em__isnull=True,
        expira_em__gt=timezone.now(),
    ).first()
    if not sessao or not sessao.usuario.is_active or not hmac.compare_digest(sessao.vinculo, vinculo(sessao.usuario)):
        raise AuthenticationFailed("Sessão encerrada. Entre novamente.")
    if sessao.atividade_em + timedelta(seconds=settings.AUTH_INATIVIDADE_SEGUNDOS) <= timezone.now():
        SessaoUsuario.objects.filter(pk=sessao.pk).update(revogada_em=timezone.now())
        raise AuthenticationFailed("Sessão encerrada por inatividade.", code="sessao_inativa")
    return sessao


class AutenticacaoCookie(JWTAuthentication):
    def authenticate(self, request):
        # Bearer também precisa da sessão revogável; JWTs anteriores à migração são rejeitados.
        header = self.get_header(request)
        raw = self.get_raw_token(header) if header is not None else request.COOKIES.get(ACCESS_COOKIE)
        if raw is None:
            return None
        token = self.get_validated_token(raw)
        sessao = validar_sessao(token)
        request.sessao = sessao
        if request.method not in ("GET", "HEAD", "OPTIONS") and request.path.startswith((
            "/api/usuarios/", "/api/grupos/", "/api/acessos/", "/api/coordenacoes/",
        )):
            from .seguranca_conta import exigir_confirmacao
            exigir_confirmacao(request, apenas_senha=True)
        return sessao.usuario, token


class CsrfAPI(CsrfViewMiddleware):
    def process_view(self, request, callback, callback_args, callback_kwargs):
        if request.path.startswith("/api/") and not request.path.startswith("/api/publico/"):
            # APIView é csrf_exempt; exigir CSRF também no login e refresh.
            return super().process_view(request, lambda: None, callback_args, callback_kwargs)
        return super().process_view(request, callback, callback_args, callback_kwargs)

    def _reject(self, request, reason):
        if request.path.startswith("/api/"):
            return JsonResponse({"detail": "Verificação de segurança falhou. Recarregue a página.", "code": "csrf_falhou"}, status=403)
        return super()._reject(request, reason)

    def process_response(self, request, response):
        response = super().process_response(request, response)
        if request.path.startswith("/api/auth/"):
            patch_cache_control(response, no_store=True, private=True)
        return response






class EsquemaCookie(OpenApiAuthenticationExtension):
    target_class = "administrativo.autenticacao.AutenticacaoCookie"
    name = "sessaoCookie"

    def get_security_definition(self, auto_schema):
        return {"type": "apiKey", "in": "cookie", "name": ACCESS_COOKIE}
