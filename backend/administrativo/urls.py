from django.urls import path
from rest_framework.routers import DefaultRouter

from .acessos_views import CatalogoAcessosView, GrupoViewSet, UsuarioViewSet
from .calendario_views import (
    CalendarioLiturgicoAnosView,
    CalendarioLiturgicoView,
    CienciaPublicaView,
    DashboardView,
    DisponibilidadePublicaView,
    EscalaMesViewSet,
    FuncaoPastoralViewSet,
    FuncoesEscolhaView,
    HorarioViewSet,
    ImportarCalendarioView,
    MensagemView,
    MensagensView,
    MissaViewSet,
    PastoraisEscolhaView,
)
from .coordenacoes_views import (
    ConfigurarCoordenacaoView,
    CoordenacoesView,
    NomearCoordenacaoView,
    PreviaCoordenacaoView,
    RetirarCoordenacaoView,
)
from .instituicao_views import (
    ComunidadesEscolhaView,
    ComunidadeViewSet,
    ConfiguracaoInstituicaoLogoView,
    ConfiguracaoInstituicaoRestaurarView,
    ConfiguracaoInstituicaoView,
    InstituicaoLogoPublicaView,
    InstituicaoPublicaView,
)
from .lgpd import (
    AceiteUsuarioView,
    HealthView,
    LgpdPublicaView,
    LinkLgpdMembroView,
    LinksLgpdView,
    ReativarMembroView,
    ReenviarLinkLgpdView,
    RevogarConsentimentoView,
)
from .pessoas_membros import PessoaParaMembroView, PessoasParaMembroView
from .seguranca_conta import AtividadeView, ConfirmarIdentidadeView, SegurancaContaView
from .sessoes import CsrfView, LoginCodigoView, LoginView, LogoutView, RefreshView, RevogarNavegadorView
from .views import (
    DefinirSenhaView,
    DesativarMembroView,
    EnviarAvisoMembroView,
    HomologarMembroView,
    MembroCriacaoView,
    MembroFuncoesView,
    MembroHabilidadesView,
    MembroView,
    PastoralDetailView,
    PastoralListCreateView,
    RecuperarSenhaView,
    ReenviarCodigoView,
    UsuarioLogadoView,
)
from .whatsapp_views import WhatsAppReconectarView, WhatsAppStatusView

urlpatterns = [
    path("auth/csrf/", CsrfView.as_view(), name="auth-csrf"),
    path("auth/dispositivo/revogar/", RevogarNavegadorView.as_view(), name="auth-dispositivo-revogar"),
    path("acessos/catalogo/", CatalogoAcessosView.as_view()),
    path("health/", HealthView.as_view(), name="health"),
    path("whatsapp/status/", WhatsAppStatusView.as_view(), name="whatsapp-status"),
    path("whatsapp/reconectar/", WhatsAppReconectarView.as_view(), name="whatsapp-reconectar"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/login/codigo/", LoginCodigoView.as_view(), name="auth-login-codigo"),
    path("auth/login/codigo/reenviar/", ReenviarCodigoView.as_view(), name="auth-login-codigo-reenviar"),
    path("auth/me/", UsuarioLogadoView.as_view(), name="auth-me"),
    path("auth/refresh/", RefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/recuperar-senha/", RecuperarSenhaView.as_view(), name="auth-recuperar-senha"),
    path("auth/definir-senha/", DefinirSenhaView.as_view(), name="auth-definir-senha"),
    path("pastorais/escolha/", PastoraisEscolhaView.as_view(), name="pastoral-escolha"),
    path("funcoes/escolha/", FuncoesEscolhaView.as_view(), name="funcao-escolha"),
    path("pastorais/", PastoralListCreateView.as_view(), name="pastoral-lista-criacao"),
    path("pastorais/<int:pk>/", PastoralDetailView.as_view(), name="pastoral-detalhe"),
    path("membros/", MembroCriacaoView.as_view(), name="membro-criacao"),
    path("membros/links-lgpd/", LinksLgpdView.as_view(), name="membro-links-lgpd"),
    path("membros/<int:pk>/", MembroView.as_view(), name="membro-detalhe"),
    path("membros/<int:pk>/link-lgpd/", LinkLgpdMembroView.as_view(), name="membro-link-lgpd"),
    path("membros/<int:pk>/homologar/", HomologarMembroView.as_view(), name="membro-homologar"),
    path("membros/<int:pk>/desativar/", DesativarMembroView.as_view(), name="membro-desativar"),
    path("membros/<int:pk>/funcoes/", MembroFuncoesView.as_view(), name="membro-funcoes"),
    path("membros/<int:pk>/habilidades/", MembroHabilidadesView.as_view(), name="membro-habilidades"),
    path("membros/<int:pk>/enviar-aviso/", EnviarAvisoMembroView.as_view(), name="membro-enviar-aviso"),
]


router = DefaultRouter()
urlpatterns += [
    path("membros/pessoas-disponiveis/", PessoasParaMembroView.as_view()),
    path("membros/pessoas-disponiveis/<int:pk>/", PessoaParaMembroView.as_view()),
]
urlpatterns += [
    path("auth/atividade/", AtividadeView.as_view()),
    path("auth/confirmar/", ConfirmarIdentidadeView.as_view()),
    path("auth/seguranca/", SegurancaContaView.as_view()),
    path("comunidades/escolha/", ComunidadesEscolhaView.as_view(), name="comunidade-escolha"),
]
router.register("usuarios", UsuarioViewSet, basename="usuario")
router.register("grupos", GrupoViewSet, basename="grupo")
router.register("escalas-mes", EscalaMesViewSet, basename="escala-mes")
router.register("missas", MissaViewSet, basename="missa")
router.register("horarios-semanais", HorarioViewSet, basename="horario-semanal")
router.register("funcoes", FuncaoPastoralViewSet, basename="funcao")
router.register("comunidades", ComunidadeViewSet, basename="comunidade")
urlpatterns += router.urls + [
    path("publico/instituicao/", InstituicaoPublicaView.as_view(), name="instituicao-publica"),
    path("publico/instituicao/logo/", InstituicaoLogoPublicaView.as_view(), name="instituicao-logo-publica"),
    path("configuracoes/instituicao/", ConfiguracaoInstituicaoView.as_view(), name="configuracao-instituicao"),
    path(
        "configuracoes/instituicao/restaurar/",
        ConfiguracaoInstituicaoRestaurarView.as_view(),
        name="configuracao-instituicao-restaurar",
    ),
    path("configuracoes/instituicao/logo/", ConfiguracaoInstituicaoLogoView.as_view(), name="configuracao-instituicao-logo"),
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



urlpatterns += [
    path("coordenacoes/", CoordenacoesView.as_view()),
    path("coordenacoes/previa/", PreviaCoordenacaoView.as_view()),
    path("coordenacoes/nomear/", NomearCoordenacaoView.as_view()),
    path("coordenacoes/<int:pk>/retirar/", RetirarCoordenacaoView.as_view()),
    path("coordenacoes/configuracao/", ConfigurarCoordenacaoView.as_view()),
    path("coordenacoes/configuracoes/<int:pk>/", ConfigurarCoordenacaoView.as_view()),
]
