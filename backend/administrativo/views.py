import logging
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.db.models import Count, Q
from django.db.models.deletion import ProtectedError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.cache import patch_cache_control
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .emails import enviar_recuperacao_de_senha
from .excecoes import conferir_versao
from .mfa import ReenvioSerializer, reenviar
from .models import (
    Escalacao,
    Membro,
    Pastoral,
    StatusAprovacao,
    Usuario,
)
from .permissions import (
    PermissaoDaAcao,
)
from .serializers import (
    DefinirSenhaSerializer,
    EnviarAvisoSerializer,
    HabilidadesSerializer,
    HomologarMembroSerializer,
    MembroListagemSerializer,
    MembroSerializer,
    PastoralSerializer,
    RecuperarSenhaSerializer,
    UsuarioLogadoSerializer,
    validar_senha,
)
from .services import whatsapp
from .services.acessos import encerrar_sessoes, exigir, filtrar
from .services.anonimizacao import anonimizar_vencidos
from .services.whatsapp_manual import montar_wa_url

MENSAGEM_RECUPERACAO = "Instruções enviadas por e-mail se cadastrado."

DetalheSerializer = inline_serializer("Detalhe", {"detail": serializers.CharField()})


class ReenviarCodigoView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "login"

    @extend_schema(request=ReenvioSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        s = ReenvioSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return Response(reenviar(s.validated_data["desafio"]))


class UsuarioLogadoView(APIView):
    """GET /api/auth/me/ -> identidade e permissões atuais do usuário autenticado."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UsuarioLogadoSerializer})
    def get(self, request):
        return Response(UsuarioLogadoSerializer(request.user).data)


class RecuperarSenhaView(APIView):
    """POST /api/auth/recuperar-senha/

    Responde sempre a mesma coisa, para não revelar se o e-mail está cadastrado.
    """

    throttle_scope = "senha"

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=RecuperarSenhaSerializer, responses={200: DetalheSerializer})
    def post(self, request):
        serializer = RecuperarSenhaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = (
            Usuario.objects.select_related("pessoa")
            .filter(email__iexact=serializer.validated_data["email"], conta_ativa=True, is_superuser=False)
            .first()
        )
        if usuario is not None:
            enviar_recuperacao_de_senha(usuario)
        elif settings.DEBUG:
            logging.getLogger(__name__).warning(
                "Recuperação de senha: nenhum e-mail enviado para %s (conta inexistente, inativa ou raiz).",
                serializer.validated_data["email"])
        return Response({"detail": MENSAGEM_RECUPERACAO})


class DefinirSenhaView(APIView):
    """POST /api/auth/definir-senha/ {uid, token, password}

    Grava a senha a partir do link enviado por e-mail (novo coordenador ou recuperação).
    """

    throttle_scope = "senha"

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=DefinirSenhaSerializer, responses={200: DetalheSerializer})
    def post(self, request):
        serializer = DefinirSenhaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data
        usuario = self._usuario_do_link(dados["uid"], dados["token"])
        if usuario is None:
            raise ValidationError({"detail": "Link inválido ou expirado."})
        validar_senha(dados["password"], usuario)
        usuario.set_password(dados["password"])
        usuario.save(update_fields=["password", "data_atualizacao"])
        # Senha nova encerra as sessões abertas; dispositivos lembrados já caem pela troca da senha.
        encerrar_sessoes(usuario)
        return Response({"detail": "Senha definida com sucesso."})

    @staticmethod
    def _usuario_do_link(uid, token):
        try:
            pk = int(force_str(urlsafe_base64_decode(uid)))
        except (TypeError, ValueError, OverflowError):
            return None
        usuario = Usuario.objects.select_related("pessoa").filter(pk=pk, conta_ativa=True, is_superuser=False).first()
        if usuario is None or not default_token_generator.check_token(usuario, token):
            return None
        return usuario


def _pastorais_com_contagem():
    """Pastorais com o total de membros vinculados e de funções ativas (para a tela de Configurações)."""
    return Pastoral.objects.annotate(
        total_membros=Count("membros", distinct=True),
        total_funcoes=Count("funcoes", filter=Q(funcoes__ativa=True), distinct=True),
    ).order_by("nome")  # consultas agregadas não aplicam o Meta.ordering


class PastoralListCreateView(APIView):
    """Lista e gerencia pastorais conforme a permissão específica e seu alcance."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: PastoralSerializer(many=True)})
    def get(self, request):
        pastorais = _pastorais_com_contagem()
        pastorais = filtrar(pastorais, request.user, "pastorais.consultar", campo="pk")
        return Response(PastoralSerializer(pastorais, many=True).data)

    @extend_schema(request=PastoralSerializer, responses={201: PastoralSerializer})
    def post(self, request):
        serializer = PastoralSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        pastoral = serializer.save()
        return Response(PastoralSerializer(pastoral).data, status=status.HTTP_201_CREATED)


class PastoralDetailView(APIView):
    """Consulta (no escopo do perfil); atualiza e exclui só o Administrador."""

    permission_classes = [PermissaoDaAcao]

    def get_object(self, pk):
        exigir(self.request.user, self.request.codigo_acesso, pk)
        return get_object_or_404(_pastorais_com_contagem(), pk=pk)

    def _atualizar(self, request, pk, parcial):
        pastoral = self.get_object(pk)
        conferir_versao(request.data, pastoral)
        serializer = PastoralSerializer(pastoral, data=request.data, partial=parcial)
        serializer.is_valid(raise_exception=True)
        pastoral = serializer.save()
        return Response(PastoralSerializer(pastoral).data)

    @extend_schema(responses={200: PastoralSerializer})
    def get(self, request, pk):
        return Response(PastoralSerializer(self.get_object(pk)).data)

    @extend_schema(request=PastoralSerializer, responses={200: PastoralSerializer, 409: DetalheSerializer})
    def put(self, request, pk):
        return self._atualizar(request, pk, parcial=False)

    @extend_schema(request=PastoralSerializer, responses={200: PastoralSerializer, 409: DetalheSerializer})
    def patch(self, request, pk):
        return self._atualizar(request, pk, parcial=True)

    @extend_schema(responses={204: None, 409: DetalheSerializer})
    def delete(self, request, pk):
        pastoral = self.get_object(pk)
        if pastoral.permissaousuario_set.exists() or pastoral.permissaogrupo_set.exists():
            return Response({"detail": "Remova a pastoral das configurações de acesso antes de excluí-la.",
                             "code": "pastoral_vinculada"}, status=409)
        # As funções saem junto com a pastoral (CASCADE); se alguma já foi usada numa escala,
        # apagar a pastoral limparia esse histórico, então a exclusão é recusada.
        if Escalacao.objects.filter(funcao__pastoral=pastoral).exists():
            return Response(
                {"detail": "Não é possível excluir: há escalas registradas com funções desta pastoral.",
                 "code": "pastoral_com_historico"},
                status=status.HTTP_409_CONFLICT,
            )
        try:
            with transaction.atomic():
                pastoral.delete()
        except ProtectedError:
            return Response(
                {"detail": "Não é possível excluir uma pastoral que possui dados vinculados.", "code": "pastoral_vinculada"},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class MembroCriacaoView(APIView):
    """Lista e cadastra membros."""

    permission_classes = [PermissaoDaAcao]

    def get_permissions(self):
        if self.request.method == "POST":
            return [PermissaoDaAcao()]
        return super().get_permissions()

    @extend_schema(operation_id="membros_listar", responses={200: inline_serializer("MembrosListados", {
        "count": serializers.IntegerField(),
        "results": MembroListagemSerializer(many=True),
    })})
    def get(self, request):
        anonimizar_vencidos()
        membros = Membro.objects.select_related(
            "pastoral", "responsavel",
        ).all()
        pastoral_id = request.query_params.get("pastoral_id")
        if pastoral_id:
            try:
                pastoral_id = int(pastoral_id)
            except ValueError:
                raise ValidationError({"pastoral_id": "Pastoral inválida."}) from None
        membros = filtrar(membros, request.user, "membros.consultar", pastoral_id=pastoral_id)
        status_aprovacao = request.query_params.get("status_aprovacao")
        if status_aprovacao:
            membros = membros.filter(status_aprovacao=status_aprovacao)
        ativo = request.query_params.get("ativo")
        if ativo in ("true", "false"):
            membros = membros.filter(ativo=ativo == "true")
        # Anonimizados ficam fora da lista; o Admin pode vê-los com ?anonimizados=true.
        if not (request.query_params.get("anonimizados") == "true" and request.user.pode("lgpd.consultar_anonimizados")):
            membros = membros.filter(anonimizado=False)
        if request.query_params.get("anonimizados") == "true":
            membros = filtrar(membros, request.user, "lgpd.consultar_anonimizados")
        busca = request.query_params.get("search")
        if busca:
            membros = membros.filter(nome_completo__icontains=busca)

        resultados = MembroListagemSerializer(membros, many=True).data
        return Response({"count": len(resultados), "results": resultados})

    @extend_schema(request=MembroSerializer, responses={201: MembroSerializer})
    def post(self, request):
        serializer = MembroSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        exigir(request.user, "membros.cadastrar", serializer.validated_data["pastoral"].pk)
        with transaction.atomic():
            membro = serializer.save()
        return Response(MembroSerializer(membro).data, status=status.HTTP_201_CREATED)


class MembroView(APIView):
    """Consulta (Pároco, Admin e Coordenador da pastoral) e edição (Admin e Coordenador da pastoral)."""

    permission_classes = [PermissaoDaAcao]

    def get_permissions(self):
        if self.request.method == "GET":
            return [PermissaoDaAcao()]
        return super().get_permissions()

    @extend_schema(responses={200: MembroSerializer})
    def get(self, request, pk):
        anonimizar_vencidos()
        membro = self.get_object(request, pk)
        return Response(MembroSerializer(membro).data)

    @extend_schema(request=MembroSerializer, responses={200: MembroSerializer})
    def put(self, request, pk):
        membro = self.get_object(request, pk)
        serializer = MembroSerializer(membro, data=request.data)
        serializer.is_valid(raise_exception=True)
        exigir(request.user, "membros.editar", serializer.validated_data["pastoral"].pk)
        with transaction.atomic():
            # Confere de novo com a linha travada: um formulário aberto antes da revogação ou do
            # desligamento vencido não pode regravar nome, telefone e responsável já apagados.
            atual = Membro.objects.select_for_update().get(pk=membro.pk)
            if atual.anonimizado:
                raise ValidationError({"detail": "Os dados deste membro foram anonimizados e não podem ser editados."})
            membro = serializer.save()
        return Response(MembroSerializer(membro).data)

    def get_object(self, request, pk):
        membro = get_object_or_404(Membro.objects.select_related("pastoral", "responsavel"), pk=pk)
        self.check_object_permissions(request, membro)
        return membro


class HomologarMembroView(APIView):
    """Aprovação ou recusa do cadastro, por Pároco ou Administrador."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(
        request=HomologarMembroSerializer,
        responses={200: inline_serializer("MembroHomologado", {
            "id": serializers.IntegerField(),
            "status_aprovacao": serializers.CharField(),
        })},
    )
    def patch(self, request, pk):
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        if membro.status_aprovacao != StatusAprovacao.PENDENTE:
            raise ValidationError({"detail": "Somente membros pendentes podem ser homologados."})
        serializer = HomologarMembroSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        aprovar = serializer.validated_data["acao"] == HomologarMembroSerializer.APROVAR
        membro.status_aprovacao = StatusAprovacao.APROVADO if aprovar else StatusAprovacao.RECUSADO
        membro.save(update_fields=["status_aprovacao", "data_atualizacao"])
        if aprovar:
            from .lgpd import agendar_link
            agendar_link(membro)
        return Response({"id": membro.pk, "status_aprovacao": membro.status_aprovacao})


class DesativarMembroView(APIView):
    """Desativação por Pároco ou Administrador (UC 1.5).

    ``modo``:
    - ``TEMPORARIO`` (padrão): só sai das escalas; os dados ficam e dá para reativar.
    - ``DESLIGAR``: desativa e agenda a anonimização para depois do prazo do termo LGPD.
      Também vale para quem já estava desativado temporariamente.
    """

    permission_classes = [PermissaoDaAcao]

    @extend_schema(
        request=inline_serializer("DesativarMembro", {
            "modo": serializers.ChoiceField(choices=["TEMPORARIO", "DESLIGAR"], required=False),
        }),
        responses={200: inline_serializer("MembroDesativado", {
            "id": serializers.IntegerField(),
            "ativo": serializers.BooleanField(),
            "anonimizar_em": serializers.DateTimeField(allow_null=True),
        })},
    )
    def patch(self, request, pk):
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        modo = (request.data or {}).get("modo", "TEMPORARIO")
        if modo not in ("TEMPORARIO", "DESLIGAR"):
            raise ValidationError({"detail": "Modo inválido."})
        if membro.anonimizado or membro.status_aprovacao != StatusAprovacao.APROVADO:
            raise ValidationError({"detail": "Somente membros aprovados podem ser desativados."})
        if modo == "TEMPORARIO" and not membro.ativo:
            raise ValidationError({"detail": "Este membro já está desativado."})
        if modo == "DESLIGAR" and membro.anonimizar_em:
            raise ValidationError({"detail": "O desligamento deste membro já está agendado."})
        membro.ativo = False
        if modo == "DESLIGAR":
            membro.anonimizar_em = timezone.now() + timedelta(seconds=settings.PRAZO_ANONIMIZACAO_SEGUNDOS)
        membro.save(update_fields=["ativo", "anonimizar_em", "data_atualizacao"])
        return Response({"id": membro.pk, "ativo": membro.ativo, "anonimizar_em": membro.anonimizar_em})


class EnviarAvisoMembroView(APIView):
    """POST /api/membros/{id}/enviar-aviso/ {mensagem} (UC 1.6).

    Admin ou Coordenador da pastoral do membro. Menor de idade: o aviso vai para o
    telefone do responsável legal (RN-11). O disparo acontece após o commit.
    """

    permission_classes = [PermissaoDaAcao]

    @extend_schema(
        request=EnviarAvisoSerializer,
        responses={200: inline_serializer("AvisoEnviado", {
            "status": serializers.CharField(),
            "destinatario": serializers.CharField(),
            "enviado_para_responsavel": serializers.BooleanField(),
            "wa_url": serializers.CharField(required=False),
        })},
    )
    def post(self, request, pk):
        membro = get_object_or_404(Membro.objects.select_related("responsavel"), pk=pk)
        self.check_object_permissions(request, membro)
        serializer = EnviarAvisoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        mensagem = serializer.validated_data["mensagem"]

        telefone = whatsapp.destinatario(membro)
        if not telefone or (whatsapp.modo_whatsapp() == "manual" and not whatsapp.normalizar_telefone(telefone)):
            raise ValidationError({
                "detail": "O membro (ou o responsável legal) não tem telefone cadastrado. Atualize o cadastro.",
            })
        para_responsavel = whatsapp.e_menor(membro)

        if whatsapp.modo_whatsapp() == "manual":
            response = Response({
                "status": "MANUAL",
                "destinatario": telefone,
                "enviado_para_responsavel": para_responsavel,
                "wa_url": montar_wa_url(telefone, mensagem),
            })
            patch_cache_control(response, no_store=True, private=True)
            return response

        try:
            whatsapp.get_cliente().enviar(telefone, mensagem)
        except whatsapp.WhatsAppIndisponivel:
            return Response({"detail": "Não foi possível enviar pelo WhatsApp agora. Tente novamente mais tarde.",
                             "code": "whatsapp_indisponivel"}, status=502)
        return Response({
            "status": "ENVIADO",
            "destinatario": telefone,
            "enviado_para_responsavel": para_responsavel,
        })


class MembroHabilidadesView(APIView):
    """PATCH /api/membros/<pk>/habilidades/: funções que o membro sabe exercer (usadas na geração da escala)."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(request=HabilidadesSerializer, responses={200: HabilidadesSerializer})
    def patch(self, request, pk):
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        if membro.anonimizado:
            raise ValidationError({"detail": "Os dados deste membro foram anonimizados e não podem ser editados."})
        s = HabilidadesSerializer(data=request.data, context={"membro": membro})
        s.is_valid(raise_exception=True)
        membro.habilidades.set(s.validated_data["habilidades"])
        return Response({"habilidades": sorted(f.pk for f in s.validated_data["habilidades"])})


class MembroFuncoesView(APIView):
    """GET /api/membros/<pk>/funcoes/: quantas vezes o membro serviu em cada função.

    ``servidas`` conta missas que já aconteceram; ``agendadas``, as próximas.
    Escalações sem função entram como "Sem função".
    """

    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request, pk):
        from collections import defaultdict

        from .models import Escalacao
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        agora = timezone.now()
        contagem = defaultdict(lambda: {"servidas": 0, "agendadas": 0, "ultima": None, "proxima": None})
        for funcao, data in Escalacao.objects.filter(membro=membro).values_list("funcao__nome", "missa__data"):
            item = contagem[funcao or "Sem função"]
            if data <= agora:
                item["servidas"] += 1
                if item["ultima"] is None or data > item["ultima"]:
                    item["ultima"] = data
            else:
                item["agendadas"] += 1
                if item["proxima"] is None or data < item["proxima"]:
                    item["proxima"] = data
        linhas = sorted(({"funcao": f, **v} for f, v in contagem.items()),
                        key=lambda x: (x["funcao"] == "Sem função", -x["servidas"], x["funcao"]))
        return Response(linhas)
