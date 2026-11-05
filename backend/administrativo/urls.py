from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .calendario_views import (
    CalendarioLiturgicoAnosView,
    CalendarioLiturgicoView,
    CienciaPublicaView,
    DashboardView,
    DisponibilidadePublicaView,
    EscalaMesViewSet,
    FuncaoPastoralViewSet,
    HorarioViewSet,
    ImportarCalendarioView,
    MensagemView,
    MensagensView,
    MissaViewSet,
)
from .lgpd import (
    AceiteUsuarioView,
    HealthView,
    LgpdPublicaView,
    ReativarMembroView,
    ReenviarLinkLgpdView,
    RevogarConsentimentoView,
)
from .views import (
    AlterarPerfilView,
    DefinirSenhaView,
    DesativarMembroView,
    EnviarAvisoMembroView,
    HomologarMembroView,
    LoginCodigoView,
    LoginView,
    LogoutView,
    MembroCriacaoView,
    MembroFuncoesView,
    MembroView,
    PastoralDetailView,
    PastoralListCreateView,
    PessoaListView,
    RecuperarSenhaView,
    UsuarioLogadoView,
)
from .whatsapp_views import WhatsAppReconectarView, WhatsAppStatusView

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("whatsapp/status/", WhatsAppStatusView.as_view(), name="whatsapp-status"),
    path("whatsapp/reconectar/", WhatsAppReconectarView.as_view(), name="whatsapp-reconectar"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/login/codigo/", LoginCodigoView.as_view(), name="auth-login-codigo"),
    path("auth/me/", UsuarioLogadoView.as_view(), name="auth-me"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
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
    path("membros/<int:pk>/funcoes/", MembroFuncoesView.as_view(), name="membro-funcoes"),
    path("membros/<int:pk>/enviar-aviso/", EnviarAvisoMembroView.as_view(), name="membro-enviar-aviso"),
]


router = DefaultRouter()
router.register("escalas-mes", EscalaMesViewSet, basename="escala-mes")
router.register("missas", MissaViewSet, basename="missa")
router.register("horarios-semanais", HorarioViewSet, basename="horario-semanal")
router.register("funcoes", FuncaoPastoralViewSet, basename="funcao")
urlpatterns += router.urls + [
    path("publico/disponibilidade/<str:token>/", DisponibilidadePublicaView.as_view()),
    path("publico/ciencia/<str:token>/", CienciaPublicaView.as_view()),
    path("publico/lgpd/<str:token>/", LgpdPublicaView.as_view(), name="lgpd-publico"),
    path("auth/aceitar-lgpd/", AceiteUsuarioView.as_view(), name="auth-aceitar-lgpd"),
    path("membros/<int:pk>/reenviar-lgpd/", ReenviarLinkLgpdView.as_view(), name="membro-reenviar-lgpd"),
    path("membros/<int:pk>/reativar/", ReativarMembroView.as_view(), name="membro-reativar"),
    path("membros/<int:pk>/revogar-consentimento/", RevogarConsentimentoView.as_view(), name="membro-revogar"),
    path("dashboard/", DashboardView.as_view()),
    path("mensagens/", MensagensView.as_view(), name="mensagens"),
    path("calendario-liturgico/", CalendarioLiturgicoView.as_view(), name="calendario-liturgico"),
    path("calendario-liturgico/anos/", CalendarioLiturgicoAnosView.as_view(), name="calendario-liturgico-anos"),
    path("calendario-liturgico/importar/", ImportarCalendarioView.as_view(), name="calendario-liturgico-importar"),
    path("mensagens/<str:chave>/", MensagemView.as_view(), name="mensagem"),
]
