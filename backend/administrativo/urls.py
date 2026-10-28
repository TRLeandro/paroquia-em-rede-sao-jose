from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .mvp_views import (
    CienciaPublicaView,
    DashboardView,
    DisponibilidadePublicaView,
    EscalaMesViewSet,
    HorarioViewSet,
    MissaViewSet,
)
from .views import (
    AlterarPerfilView,
    DefinirSenhaView,
    DesativarMembroView,
    EnviarAvisoMembroView,
    HomologarMembroView,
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
    path("membros/", MembroCriacaoView.as_view(), name="membro-criacao"),
    path("membros/<int:pk>/", MembroView.as_view(), name="membro-detalhe"),
    path("membros/<int:pk>/homologar/", HomologarMembroView.as_view(), name="membro-homologar"),
    path("membros/<int:pk>/desativar/", DesativarMembroView.as_view(), name="membro-desativar"),
    path("membros/<int:pk>/enviar-aviso/", EnviarAvisoMembroView.as_view(), name="membro-enviar-aviso"),
]


router = DefaultRouter()
router.register("escalas-mes", EscalaMesViewSet, basename="escala-mes")
router.register("missas", MissaViewSet, basename="missa")
router.register("horarios-semanais", HorarioViewSet, basename="horario-semanal")
urlpatterns += router.urls + [
    path("publico/disponibilidade/<str:token>/", DisponibilidadePublicaView.as_view()),
    path("publico/ciencia/<str:token>/", CienciaPublicaView.as_view()),
    path("dashboard/", DashboardView.as_view()),
]
