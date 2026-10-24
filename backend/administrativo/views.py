from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.db.models import Q
from django.db.models.deletion import ProtectedError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .emails import enviar_boas_vindas_coordenador, enviar_recuperacao_de_senha
from .models import (
    CalendarioLiturgico,
    Membro,
    Pastoral,
    Perfil,
    Pessoa,
    StatusAprovacao,
    StatusCalendario,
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
    CalendarioFiltroSerializer,
    CalendarioLiturgicoSerializer,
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

MENSAGEM_RECUPERACAO = "Instruções enviadas por e-mail se cadastrado."

DetalheSerializer = inline_serializer("Detalhe", {"detail": serializers.CharField()})


class LoginView(TokenObtainPairView):
    """POST /api/auth/login/ -> {access, refresh, user}."""

    serializer_class = LoginSerializer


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


class CalendarioListCreateView(APIView):
    """Lista e cria calendários litúrgicos mensais."""

    permission_classes = [IsPastoralManager]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsPastoralManager()]
        return [IsAuthenticated()]

    @extend_schema(parameters=[CalendarioFiltroSerializer], responses={200: inline_serializer("CalendariosListados", {
        "count": serializers.IntegerField(),
        "results": CalendarioLiturgicoSerializer(many=True),
    })})
    def get(self, request):
        calendarios = CalendarioLiturgico.objects.select_related(
            "criado_por__pessoa", "aprovado_por__pessoa",
        )
        filtros = CalendarioFiltroSerializer(data=request.query_params.dict())
        filtros.is_valid(raise_exception=True)
        ano = filtros.validated_data.get("ano")
        if ano is not None:
            calendarios = calendarios.filter(ano=ano)
        resultados = CalendarioLiturgicoSerializer(calendarios, many=True).data
        return Response({"count": len(resultados), "results": resultados})

    @extend_schema(request=CalendarioLiturgicoSerializer, responses={201: CalendarioLiturgicoSerializer})
    def post(self, request):
        serializer = CalendarioLiturgicoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        calendario = serializer.save(criado_por=request.user)
        return Response(CalendarioLiturgicoSerializer(calendario).data, status=status.HTTP_201_CREATED)


class CalendarioDetailView(APIView):
    """Consulta, edita ou exclui um calendário litúrgico."""

    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.request.method == "PUT":
            return [IsPastoralManager()]
        return [IsAuthenticated()]

    @staticmethod
    def get_object(pk):
        return get_object_or_404(CalendarioLiturgico, pk=pk)

    @extend_schema(responses={200: CalendarioLiturgicoSerializer})
    def get(self, request, pk):
        calendario = self.get_object(pk)
        return Response(CalendarioLiturgicoSerializer(calendario).data)

    @extend_schema(request=CalendarioLiturgicoSerializer, responses={200: CalendarioLiturgicoSerializer})
    def put(self, request, pk):
        calendario = self.get_object(pk)
        if calendario.status != StatusCalendario.RASCUNHO:
            raise ValidationError({"detail": "Somente calendários em rascunho podem ser editados."})
        serializer = CalendarioLiturgicoSerializer(calendario, data=request.data)
        serializer.is_valid(raise_exception=True)
        calendario = serializer.save()
        return Response(CalendarioLiturgicoSerializer(calendario).data)

    @extend_schema(responses={204: None})
    def delete(self, request, pk):
        if not any(perfil in request.user.perfis for perfil in (Perfil.PAROCO, Perfil.ADMINISTRADOR)):
            raise PermissionDenied("Apenas o Pároco ou o Administrador pode excluir o calendário.")
        self.get_object(pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class HomologarCalendarioView(APIView):
    """Homologa e publica um calendário para Pároco ou Administrador."""

    permission_classes = [IsPadreOrAdmin]

    @extend_schema(
        request=inline_serializer(
            "HomologarCalendarioRequest",
            {"acao": serializers.ChoiceField(choices=["APROVAR"])},
        ),
        responses={200: inline_serializer("CalendarioHomologado", {
            "id": serializers.IntegerField(),
            "status": serializers.CharField(),
            "aprovado_por": serializers.CharField(allow_null=True),
            "aprovado_em": serializers.DateTimeField(allow_null=True),
        })},
    )
    def patch(self, request, pk):
        calendario = self.get_object(pk)
        acao = request.data.get("acao")
        if acao != "APROVAR":
            raise ValidationError({"acao": "Ação inválida. Use APROVAR."})

        if calendario.status != StatusCalendario.PUBLICADO:
            if calendario.status == StatusCalendario.CANCELADO:
                raise ValidationError({"detail": "Calendário cancelado não pode ser homologado."})
            calendario.status = StatusCalendario.PUBLICADO
            calendario.aprovado_por = request.user
            calendario.aprovado_em = timezone.now()
            calendario.save(update_fields=[
                "status", "aprovado_por", "aprovado_em", "data_atualizacao",
            ])
        return Response({
            "id": calendario.pk,
            "status": calendario.status,
            "aprovado_por": calendario.aprovado_por.pessoa.nome_completo if calendario.aprovado_por else None,
            "aprovado_em": calendario.aprovado_em,
        })

    @staticmethod
    def get_object(pk):
        return get_object_or_404(CalendarioLiturgico, pk=pk)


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


class PastoralListCreateView(APIView):
    """Lista e cadastra pastorais."""

    permission_classes = [IsPastoralManager]

    @extend_schema(responses={200: PastoralSerializer(many=True)})
    def get(self, request):
        pastorais = Pastoral.objects.all()
        return Response(PastoralSerializer(pastorais, many=True).data)

    @extend_schema(request=PastoralSerializer, responses={201: PastoralSerializer})
    def post(self, request):
        serializer = PastoralSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        pastoral = serializer.save()
        return Response(PastoralSerializer(pastoral).data, status=status.HTTP_201_CREATED)


class PastoralDetailView(APIView):
    """Consulta, atualiza e exclui uma pastoral."""

    permission_classes = [IsPastoralManager]

    def get_object(self, pk):
        return get_object_or_404(Pastoral, pk=pk)

    @extend_schema(responses={200: PastoralSerializer})
    def get(self, request, pk):
        return Response(PastoralSerializer(self.get_object(pk)).data)

    @extend_schema(request=PastoralSerializer, responses={200: PastoralSerializer})
    def put(self, request, pk):
        pastoral = self.get_object(pk)
        serializer = PastoralSerializer(pastoral, data=request.data)
        serializer.is_valid(raise_exception=True)
        pastoral = serializer.save()
        return Response(PastoralSerializer(pastoral).data)

    @extend_schema(request=PastoralSerializer, responses={200: PastoralSerializer})
    def patch(self, request, pk):
        pastoral = self.get_object(pk)
        serializer = PastoralSerializer(pastoral, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        pastoral = serializer.save()
        return Response(PastoralSerializer(pastoral).data)

    @extend_schema(responses={204: None, 409: DetalheSerializer})
    def delete(self, request, pk):
        pastoral = self.get_object(pk)
        try:
            with transaction.atomic():
                pastoral.delete()
        except ProtectedError:
            return Response(
                {"detail": "Não é possível excluir uma pastoral que possui dados vinculados."},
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

    @extend_schema(responses={200: inline_serializer("MembrosListados", {
        "count": serializers.IntegerField(),
        "results": MembroListagemSerializer(many=True),
    })})
    def get(self, request):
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
            membros = membros.filter(pastoral_id=pastoral_id)
        status_aprovacao = request.query_params.get("status_aprovacao")
        if status_aprovacao:
            membros = membros.filter(status_aprovacao=status_aprovacao)
        ativo = request.query_params.get("ativo")
        if ativo in ("true", "false"):
            membros = membros.filter(ativo=ativo == "true")
        busca = request.query_params.get("search")
        if busca:
            membros = membros.filter(nome_completo__icontains=busca)

        resultados = MembroListagemSerializer(membros, many=True).data
        return Response({"count": len(resultados), "results": resultados})

    @extend_schema(request=MembroSerializer, responses={201: MembroSerializer})
    def post(self, request):
        serializer = MembroSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = request.user
        if Perfil.COORDENADOR in usuario.perfis and Perfil.ADMINISTRADOR not in usuario.perfis:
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
        membro = self.get_object(request, pk)
        return Response(MembroSerializer(membro).data)

    @extend_schema(request=MembroSerializer, responses={200: MembroSerializer})
    def put(self, request, pk):
        membro = self.get_object(request, pk)
        serializer = MembroSerializer(membro, data=request.data)
        serializer.is_valid(raise_exception=True)
        if (
            Perfil.COORDENADOR in request.user.perfis
            and Perfil.ADMINISTRADOR not in request.user.perfis
            and serializer.validated_data["pastoral"].pk != request.user.pastoral_id
        ):
            raise PermissionDenied("Você só pode editar membros da pastoral que coordena.")
        with transaction.atomic():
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
        return Response({"id": membro.pk, "status_aprovacao": membro.status_aprovacao})


class DesativarMembroView(APIView):
    """Desativação lógica (Pessoa.ativo = False), por Pároco ou Administrador."""

    permission_classes = [IsPadreOrAdmin]

    @extend_schema(
        request=None,
        responses={200: inline_serializer("MembroDesativado", {
            "id": serializers.IntegerField(),
            "ativo": serializers.BooleanField(),
        })},
    )
    def patch(self, request, pk):
        membro = get_object_or_404(Membro, pk=pk)
        self.check_object_permissions(request, membro)
        if membro.status_aprovacao != StatusAprovacao.APROVADO or not membro.ativo:
            raise ValidationError({"detail": "Somente membros aprovados e ativos podem ser desativados."})
        membro.ativo = False
        membro.save(update_fields=["ativo", "data_atualizacao"])
        return Response({"id": membro.pk, "ativo": membro.ativo})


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

        transaction.on_commit(lambda: whatsapp.get_cliente().enviar(telefone, mensagem))
        return Response({
            "status": "ENVIADO",
            "destinatario": telefone,
            "enviado_para_responsavel": para_responsavel,
        })
