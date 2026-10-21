from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.shortcuts import get_object_or_404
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
from .models import Perfil, Pessoa, Usuario
from .permissions import IsPadreOrAdmin
from .serializers import (
    AlterarPerfilSerializer,
    DefinirSenhaSerializer,
    LoginSerializer,
    RecuperarSenhaSerializer,
    UsuarioLogadoSerializer,
    validar_senha,
)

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
