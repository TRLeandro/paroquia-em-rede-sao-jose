from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AlterarPerfilView,
    CalendarioDetailView,
    CalendarioListCreateView,
    DefinirSenhaView,
    DesativarMembroView,
    EnviarAvisoMembroView,
    HomologarMembroView,
    HomologarCalendarioView,
    LoginView,
    MembroCriacaoView,
    MembroView,
    PastoralDetailView,
    PastoralListCreateView,
    PessoaListView,
    RecuperarSenhaView,
    UsuarioLogadoView,
)

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/me/", UsuarioLogadoView.as_view(), name="auth-me"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/recuperar-senha/", RecuperarSenhaView.as_view(), name="auth-recuperar-senha"),
    path("auth/definir-senha/", DefinirSenhaView.as_view(), name="auth-definir-senha"),
    path("pessoas/", PessoaListView.as_view(), name="pessoa-lista"),
    path("pessoas/<int:pk>/alterar-perfil/", AlterarPerfilView.as_view(), name="pessoa-alterar-perfil"),
    path("pastorais/", PastoralListCreateView.as_view(), name="pastoral-lista-criacao"),
    path("pastorais/<int:pk>/", PastoralDetailView.as_view(), name="pastoral-detalhe"),
    path("calendarios/", CalendarioListCreateView.as_view(), name="calendario-lista-criacao"),
    path("calendarios/<int:pk>/", CalendarioDetailView.as_view(), name="calendario-detalhe"),
    path("calendarios/<int:pk>/homologar/", HomologarCalendarioView.as_view(), name="calendario-homologar"),
    path("membros/", MembroCriacaoView.as_view(), name="membro-criacao"),
    path("membros/<int:pk>/", MembroView.as_view(), name="membro-detalhe"),
    path("membros/<int:pk>/homologar/", HomologarMembroView.as_view(), name="membro-homologar"),
    path("membros/<int:pk>/desativar/", DesativarMembroView.as_view(), name="membro-desativar"),
    path("membros/<int:pk>/enviar-aviso/", EnviarAvisoMembroView.as_view(), name="membro-enviar-aviso"),
]
