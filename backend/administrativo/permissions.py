"""Permissão por operação: nenhuma autorização deriva de perfis ou nomes de modelos."""

from rest_framework.permissions import BasePermission

from .services.acessos import carregar_acessos_requisicao, exigir

ACOES = {
    "PastoralListCreateView": {"GET": "pastorais.consultar", "POST": "pastorais.cadastrar"},
    "PastoralDetailView": {
        "GET": "pastorais.consultar",
        "PATCH": "pastorais.editar",
        "PUT": "pastorais.editar",
        "DELETE": "pastorais.excluir",
    },
    "MembroCriacaoView": {"GET": "membros.consultar", "POST": "membros.cadastrar"},
    "MembroView": {"GET": "membros.consultar", "PUT": "membros.editar"},
    "HomologarMembroView": {"PATCH": "membros.homologar"},
    "DesativarMembroView": {"PATCH": "membros.desativar"},
    "EnviarAvisoMembroView": {"POST": "membros.enviar_aviso"},
    "MembroFuncoesView": {"GET": "membros.consultar"},
    "MembroHabilidadesView": {"PATCH": "membros.editar"},
    "ReenviarLinkLgpdView": {"POST": "lgpd.reenviar"},
    "LinksLgpdView": {"GET": "lgpd.reenviar"},
    "LinkLgpdMembroView": {"GET": "lgpd.reenviar"},
    "ReativarMembroView": {"PATCH": "membros.reativar"},
    "RevogarConsentimentoView": {"POST": "lgpd.revogar"},
    "DashboardView": {"GET": "painel.consultar"},
    "WhatsAppStatusView": {"GET": "whatsapp.consultar"},
    "WhatsAppReconectarView": {"POST": "whatsapp.reconectar"},
    "CalendarioLiturgicoView": {"GET": "liturgia.consultar"},
    "CalendarioLiturgicoAnosView": {"GET": "liturgia.consultar_anos"},
    "ImportarCalendarioView": {"POST": "liturgia.importar"},
    "MensagensView": {"GET": "mensagens.consultar"},
    "MensagemView": {"PUT": "mensagens.editar", "DELETE": "mensagens.restaurar"},
    "EscalaMesViewSet": {
        "list": "calendario.consultar",
        "create": "calendario.criar",
        "gerar_missas": "missas.gerar",
        "homologar": "calendario.homologar",
        "abrir_coleta": "coleta.abrir",
        "links_coleta": "disponibilidades.consultar",
        "previa": "escalas.gerar_previa",
        "excluir_escala": "escalas.excluir",
        "excluir_missas": "missas.excluir_mes",
        "escala": "escalas.consultar",
        "enviar_aprovacao": "escalas.enviar_aprovacao",
        "publicar": "escalas.publicar",
        "pdf": "escalas.exportar_pdf",
    },
    "MissaViewSet": {
        "list": "missas.consultar",
        "create": "missas.cadastrar",
        "partial_update": "missas.editar",
        "destroy": "missas.excluir",
        "escalar": "escalas.adicionar",
        "remover": "escalas.remover",
        "definir_funcao": "escalas.definir_funcao",
        "ultima_hora": "convocacoes.criar",
        "ciencias": "convocacoes.consultar_ciencias",
    },
    "HorarioViewSet": {
        "list": "horarios.consultar",
        "retrieve": "horarios.consultar",
        "create": "horarios.cadastrar",
        "partial_update": "horarios.editar",
        "destroy": "horarios.excluir",
    },
    "FuncoesEscolhaView": {"GET": "escalas.consultar"},
    "FuncaoPastoralViewSet": {
        "list": "funcoes.consultar",
        "retrieve": "funcoes.consultar",
        "create": "funcoes.cadastrar",
        "partial_update": "funcoes.editar",
        "destroy": "funcoes.excluir",
    },
    "ConfiguracaoInstituicaoView": {"GET": "instituicao.consultar", "PATCH": "instituicao.editar"},
    "ConfiguracaoInstituicaoRestaurarView": {"POST": "instituicao.editar"},
    "ConfiguracaoInstituicaoLogoView": {"POST": "instituicao.editar", "DELETE": "instituicao.editar"},
    "ComunidadeViewSet": {
        "list": "comunidades.consultar",
        "retrieve": "comunidades.consultar",
        "create": "comunidades.cadastrar",
        "partial_update": "comunidades.editar",
        "destroy": "comunidades.excluir",
    },
}


class PermissaoDaAcao(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated or not request.user.is_active:
            return False
        carregar_acessos_requisicao(request.user)
        metodo = "GET" if request.method == "HEAD" else request.method
        codigo = ACOES.get(type(view).__name__, {}).get(getattr(view, "action", metodo))
        if not codigo:
            return False
        request.codigo_acesso = codigo
        exigir(request.user, codigo)
        return True

    def has_object_permission(self, request, view, obj):
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            from rest_framework.exceptions import PermissionDenied

            from .models import Pessoa, Usuario

            if (
                isinstance(obj, Pessoa)
                and Usuario.objects.filter(pessoa_id__in=[obj.pk, getattr(obj, "responsavel_id", None)], is_superuser=True).exists()
            ):
                raise PermissionDenied("A Pessoa vinculada à raiz só pode ser alterada pelo terminal.")
        exigir(request.user, request.codigo_acesso, getattr(obj, "pastoral_id", obj.pk if type(obj).__name__ == "Pastoral" else None))
        return True
