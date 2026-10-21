from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import AlterarPerfilView, DefinirSenhaView, LoginView, RecuperarSenhaView, UsuarioLogadoView

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/me/", UsuarioLogadoView.as_view(), name="auth-me"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/recuperar-senha/", RecuperarSenhaView.as_view(), name="auth-recuperar-senha"),
    path("auth/definir-senha/", DefinirSenhaView.as_view(), name="auth-definir-senha"),
    path("pessoas/<int:pk>/alterar-perfil/", AlterarPerfilView.as_view(), name="pessoa-alterar-perfil"),
]
