from datetime import timedelta

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.db.models import Count, Q
from django.db.models.deletion import ProtectedError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenBlacklistView, TokenObtainPairView

from .emails import enviar_boas_vindas_coordenador, enviar_recuperacao_de_senha
from .excecoes import conferir_versao
from .mfa import CodigoSerializer, verificar
from .models import (
    Escalacao,
    Membro,
    Pastoral,
    Perfil,
    Pessoa,
    StatusAprovacao,
    Usuario,
)
from .permissions import (
    IsAdminOrCoordenadorOfPastoral,
    IsPadreOrAdmin,
    IsPastoralManager,
    PodeVisualizarMembro,
)
from .serializers import (
    AlterarPerfilSerializer,
    DefinirSenhaSerializer,
    EnviarAvisoSerializer,
    HomologarMembroSerializer,
    LoginSerializer,
    MembroListagemSerializer,
    MembroSerializer,
    PastoralSerializer,
    PessoaPerfilSerializer,
    RecuperarSenhaSerializer,
    UsuarioLogadoSerializer,
    validar_senha,
)
from .services import whatsapp
from .services.anonimizacao import anonimizar_vencidos

MENSAGEM_RECUPERACAO = "Instruções enviadas por e-mail se cadastrado."

DetalheSerializer = inline_serializer("Detalhe", {"detail": serializers.CharField()})


class LoginView(TokenObtainPairView):
    """POST /api/auth/login/ -> {access, refresh, user}."""

    throttle_scope = "login"

    serializer_class = LoginSerializer


class LoginCodigoView(APIView):
    """POST /api/auth/login/codigo/ {desafio, codigo} -> {access, refresh, user} (segundo fator)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "login"

    @extend_schema(request=CodigoSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        s = CodigoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        usuario = verificar(s.validated_data["desafio"], s.validated_data["codigo"])
        from django.contrib.auth.models import update_last_login
        update_last_login(None, usuario)
        return Response(LoginSerializer.emitir(usuario))


class LogoutView(TokenBlacklistView):
    """POST /api/auth/logout/ {refresh}: cancela o refresh no servidor ao sair."""

    throttle_scope = "login"


class UsuarioLogadoView(APIView):
    """GET /api/auth/me/ -> identidade e perfis atuais do usuário autenticado."""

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
            .filter(email__iexact=serializer.validated_data["email"], pessoa__ativo=True)
            .first()
        )
        if usuario is not None:
            enviar_recuperacao_de_senha(usuario)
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
        return Response({"detail": "Senha definida com sucesso."})

    @staticmethod
    def _usuario_do_link(uid, token):
        try:
            pk = int(force_str(urlsafe_base64_decode(uid)))
        except (TypeError, ValueError, OverflowError):
            return None
        usuario = Usuario.objects.select_related("pessoa").filter(pk=pk, pessoa__ativo=True).first()
        if usuario is None or not default_token_generator.check_token(usuario, token):
            return None
        return usuario


class PessoaListView(APIView):
    """GET /api/pessoas/ (Pároco/Admin) -> pessoas da tela de Perfis de acesso.

    Lista os Membros e quem tem login. O Responsável legal sem login não aparece
    sozinho: ele vem no detalhe do membro (GET /api/membros/{id}/).
    """

    permission_classes = [IsPadreOrAdmin]

    @extend_schema(responses={200: PessoaPerfilSerializer(many=True)})
    def get(self, request):
        pessoas = Pessoa.objects.filter(
            Q(membro__isnull=False) | Q(usuario__isnull=False),
        ).select_related("usuario__pastoral")
        return Response(PessoaPerfilSerializer(pessoas, many=True).data)


class AlterarPerfilView(APIView):
    """PATCH /api/pessoas/{id}/alterar-perfil/ (exclusivo Pároco/Admin).

    - PROMOVER (UC 2.1): acrescenta COORDENADOR e a pastoral. Se a pessoa ainda não tem
      login, cria o Usuario com o e-mail informado e envia o link para ela criar a senha.
    - REBAIXAR (UC 2.2): retira COORDENADOR e a pastoral. Se a pessoa ficar sem nenhum
      perfil, o Usuario é apagado (membro não tem login).
    """

    permission_classes = [IsPadreOrAdmin]

    @extend_schema(
        request=AlterarPerfilSerializer,
        responses={200: inline_serializer("PerfilAlterado", {
            "id": serializers.IntegerField(),
            "nome_completo": serializers.CharField(),
            "perfis": serializers.ListField(child=serializers.CharField()),
            "pastoral_id": serializers.IntegerField(allow_null=True),
        })},
    )
    def patch(self, request, pk):
        pessoa = get_object_or_404(Pessoa, pk=pk)
        usuario = Usuario.objects.filter(pessoa=pessoa).first()
        if usuario is not None and usuario.pk == request.user.pk:
            raise PermissionDenied("Você não pode alterar o próprio perfil.")

        serializer = AlterarPerfilSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data

        with transaction.atomic():
            if dados["acao"] == AlterarPerfilSerializer.PROMOVER:
                usuario = self._promover(pessoa, usuario, dados)
            else:
                usuario = self._rebaixar(usuario)

        return Response({
            "id": pessoa.pk,
            "nome_completo": pessoa.nome_completo,
            "perfis": list(usuario.perfis) if usuario else [],
            "pastoral_id": usuario.pastoral_id if usuario else None,
        }, status=status.HTTP_200_OK)

    def _promover(self, pessoa, usuario, dados):
        if not pessoa.ativo:
            raise ValidationError({"detail": "Pessoa inativa não pode ser promovida."})
        if usuario is not None and Perfil.ADMINISTRADOR in usuario.perfis:
            raise ValidationError({"detail": "O Administrador não participa das pastorais e não pode ser Coordenador."})
        if usuario is not None and Perfil.PAROCO in usuario.perfis:
            raise ValidationError({"detail": "O Pároco não pode ser promovido a Coordenador."})
        pastoral = dados["pastoral"]

        if usuario is None:
            email = dados.get("email")
            if not email:
                raise ValidationError({"email": "Informe o e-mail para criar o acesso do novo Coordenador."})
            if Usuario.objects.filter(email__iexact=email).exists():
                raise ValidationError({"email": "Este e-mail já está em uso por outro usuário."})
            usuario = Usuario.objects.create_user(email, pessoa, [Perfil.COORDENADOR], pastoral=pastoral)
            transaction.on_commit(lambda: enviar_boas_vindas_coordenador(usuario))
            return usuario

        if Perfil.COORDENADOR in usuario.perfis:
            raise ValidationError({"detail": "Esta pessoa já coordena uma pastoral."})
        usuario.perfis = [*usuario.perfis, Perfil.COORDENADOR]
        usuario.pastoral = pastoral
        usuario.save(update_fields=["perfis", "pastoral", "data_atualizacao"])
        return usuario

    def _rebaixar(self, usuario):
        if usuario is None or Perfil.COORDENADOR not in usuario.perfis:
            raise ValidationError({"detail": "Esta pessoa não é Coordenador."})
        restantes = [p for p in usuario.perfis if p != Perfil.COORDENADOR]
        if not restantes:
            usuario.delete()
            return None
        usuario.perfis = restantes
        usuario.pastoral = None
        usuario.save(update_fields=["perfis", "pastoral", "data_atualizacao"])
        return usuario


def _pastorais_com_contagem():
    """Pastorais com o total de membros vinculados e de funções ativas (para a tela de Configurações)."""
    return Pastoral.objects.annotate(
        total_membros=Count("membros", distinct=True),
        total_funcoes=Count("funcoes", filter=Q(funcoes__ativa=True), distinct=True),
    ).order_by("nome")  # consultas agregadas não aplicam o Meta.ordering


def _exigir_admin_de_pastorais(usuario):
    if not usuario.tem_perfil(Perfil.ADMINISTRADOR):
        raise PermissionDenied("Apenas o Administrador cadastra, edita e exclui pastorais.")


class PastoralListCreateView(APIView):
    """Lista pastorais (perfis administrativos, no seu escopo) e cadastra (só Administrador)."""

    permission_classes = [IsPastoralManager]

    @extend_schema(responses={200: PastoralSerializer(many=True)})
    def get(self, request):
        pastorais = _pastorais_com_contagem()
        if not request.user.tem_perfil(Perfil.ADMINISTRADOR, Perfil.PAROCO):
            pastorais = pastorais.filter(pk=request.user.pastoral_id)
        return Response(PastoralSerializer(pastorais, many=True).data)

    @extend_schema(request=PastoralSerializer, responses={201: PastoralSerializer})
    def post(self, request):
        _exigir_admin_de_pastorais(request.user)
        serializer = PastoralSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        pastoral = serializer.save()
        return Response(PastoralSerializer(pastoral).data, status=status.HTTP_201_CREATED)


class PastoralDetailView(APIView):
    """Consulta (no escopo do perfil); atualiza e exclui só o Administrador."""

    permission_classes = [IsPastoralManager]

    def get_object(self, pk):
        if not self.request.user.tem_perfil(Perfil.ADMINISTRADOR, Perfil.PAROCO) and pk != self.request.user.pastoral_id:
            raise PermissionDenied("Pastoral fora do seu escopo.")
        return get_object_or_404(_pastorais_com_contagem(), pk=pk)

    def _atualizar(self, request, pk, parcial):
        _exigir_admin_de_pastorais(request.user)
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
        _exigir_admin_de_pastorais(request.user)
        pastoral = self.get_object(pk)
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

    permission_classes = [IsPastoralManager]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminOrCoordenadorOfPastoral()]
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
        perfis = request.user.perfis
        if Perfil.COORDENADOR in perfis and not {
            Perfil.ADMINISTRADOR, Perfil.PAROCO,
        }.intersection(perfis):
            membros = membros.filter(pastoral_id=request.user.pastoral_id)

        pastoral_id = request.query_params.get("pastoral_id")
        if pastoral_id:
            if not request.user.tem_perfil(Perfil.ADMINISTRADOR, Perfil.PAROCO) and str(request.user.pastoral_id) != pastoral_id:
                raise PermissionDenied("Pastoral fora do seu escopo.")
            membros = membros.filter(pastoral_id=pastoral_id)
        status_aprovacao = request.query_params.get("status_aprovacao")
        if status_aprovacao:
            membros = membros.filter(status_aprovacao=status_aprovacao)
        ativo = request.query_params.get("ativo")
        if ativo in ("true", "false"):
            membros = membros.filter(ativo=ativo == "true")
        # Anonimizados ficam fora da lista; o Admin pode vê-los com ?anonimizados=true.
        if not (request.query_params.get("anonimizados") == "true" and request.user.tem_perfil(Perfil.ADMINISTRADOR)):
            membros = membros.filter(anonimizado=False)
        busca = request.query_params.get("search")
        if busca:
            membros = membros.filter(nome_completo__icontains=busca)

        resultados = MembroListagemSerializer(membros, many=True).data
        return Response({"count": len(resultados), "results": resultados})

    @extend_schema(request=MembroSerializer, responses={201: MembroSerializer})
    def post(self, request):
        serializer = MembroSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        usuario = request.user
        if Perfil.COORDENADOR in usuario.perfis and not usuario.tem_perfil(Perfil.ADMINISTRADOR, Perfil.PAROCO):
            if serializer.validated_data["pastoral"].pk != usuario.pastoral_id:
                raise PermissionDenied("Você só pode cadastrar membros na pastoral que coordena.")
        with transaction.atomic():
            membro = serializer.save()
        return Response(MembroSerializer(membro).data, status=status.HTTP_201_CREATED)


class MembroView(APIView):
    """Consulta (Pároco, Admin e Coordenador da pastoral) e edição (Admin e Coordenador da pastoral)."""

    permission_classes = [IsAdminOrCoordenadorOfPastoral]

    def get_permissions(self):
        if self.request.method == "GET":
            return [PodeVisualizarMembro()]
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
        if (
            Perfil.COORDENADOR in request.user.perfis
            and not request.user.tem_perfil(Perfil.ADMINISTRADOR, Perfil.PAROCO)
            and serializer.validated_data["pastoral"].pk != request.user.pastoral_id
        ):
            raise PermissionDenied("Você só pode editar membros da pastoral que coordena.")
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

    permission_classes = [IsPadreOrAdmin]

    @extend_schema(
        request=HomologarMembroSerializer,
        responses={200: inline_serializer("MembroHomologado", {
            "id": serializers.IntegerField(),
            "status_aprovacao": serializers.CharField(),
        })},
    )
    def patch(self, request, pk):
        membro = get_object_or_404(Membro, pk=pk)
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

    permission_classes = [IsPadreOrAdmin]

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

    permission_classes = [IsAdminOrCoordenadorOfPastoral]

    @extend_schema(
        request=EnviarAvisoSerializer,
        responses={200: inline_serializer("AvisoEnviado", {
            "status": serializers.CharField(),
            "destinatario": serializers.CharField(),
            "enviado_para_responsavel": serializers.BooleanField(),
        })},
    )
    def post(self, request, pk):
        membro = get_object_or_404(Membro.objects.select_related("responsavel"), pk=pk)
        self.check_object_permissions(request, membro)
        serializer = EnviarAvisoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        mensagem = serializer.validated_data["mensagem"]

        telefone = whatsapp.destinatario(membro)
        if not telefone:
            raise ValidationError({
                "detail": "O membro (ou o responsável legal) não tem telefone cadastrado. Atualize o cadastro.",
            })
        para_responsavel = whatsapp.e_menor(membro)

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


class MembroFuncoesView(APIView):
    """GET /api/membros/<pk>/funcoes/: quantas vezes o membro serviu em cada função.

    ``servidas`` conta missas que já aconteceram; ``agendadas``, as próximas.
    Escalações sem função entram como "Sem função".
    """

    permission_classes = [PodeVisualizarMembro]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request, pk):
        from collections import defaultdict

        from .models import Escalacao
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        agora = timezone.now()
        contagem = defaultdict(lambda: {"servidas": 0, "agendadas": 0, "ultima": None})
        for funcao, data in Escalacao.objects.filter(membro=membro).values_list("funcao__nome", "missa__data"):
            item = contagem[funcao or "Sem função"]
            if data <= agora:
                item["servidas"] += 1
                if item["ultima"] is None or data > item["ultima"]:
                    item["ultima"] = data
            else:
                item["agendadas"] += 1
        linhas = sorted(({"funcao": f, **v} for f, v in contagem.items()),
                        key=lambda x: (x["funcao"] == "Sem função", -x["servidas"], x["funcao"]))
        return Response(linhas)
