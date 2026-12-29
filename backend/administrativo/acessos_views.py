"""Gestão de contas comuns e modelos; raiz não é um recurso administrável pela web."""

from django.core import signing
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .emails import enviar_aviso_troca_email, enviar_boas_vindas_usuario
from .excecoes import conferir_versao
from .models import GrupoModelo, Membro, Pastoral, Pessoa, Usuario
from .serializers import MembroSerializer
from .services.acessos import (
    acessos_por_nomeacao,
    catalogo,
    configuracao,
    encerrar_sessoes,
    exigir,
    normalizar,
    substituir,
)


class PodeGerirAcessos(BasePermission):
    """Leitura exige acessos.consultar; qualquer gravação exige acessos.gerenciar."""

    def has_permission(self, request, view):
        leitura = request.method in ("GET", "HEAD", "OPTIONS")
        exigir(request.user, "acessos.consultar" if leitura else "acessos.gerenciar")
        return True


class PessoaContaSerializer(serializers.ModelSerializer):
    data_nascimento = serializers.DateField(required=True, allow_null=False)

    class Meta:
        model = Pessoa
        fields = ["nome_completo", "data_nascimento", "telefone"]

    def validate_data_nascimento(self, valor):
        if valor is not None and valor > timezone.localdate():
            raise serializers.ValidationError("Nascimento não pode estar no futuro.")
        return valor


class ContaEntradaSerializer(serializers.Serializer):
    dados_pessoais = PessoaContaSerializer(required=False)
    pessoa_version = serializers.IntegerField(required=False, min_value=0)
    grupo_id = serializers.IntegerField(required=False, min_value=1)
    email = serializers.EmailField(required=False)
    pessoa_id = serializers.IntegerField(required=False, min_value=1)
    pessoa = PessoaContaSerializer(required=False)
    permissoes = serializers.ListField(required=False)
    version = serializers.IntegerField(required=False, min_value=0)
    confirmar_perda_gestao = serializers.BooleanField(default=False)


def conta_dados(usuario, detalhar=False):
    return {
        **({"data_nascimento": usuario.pessoa.data_nascimento, "telefone": usuario.pessoa.telefone,
            "pessoa_version": usuario.pessoa.version} if detalhar else {}),
        "id": usuario.pk,
        "pessoa_id": usuario.pessoa_id,
        "nome_completo": usuario.nome_completo,
        "email": usuario.email,
        "conta_ativa": usuario.conta_ativa,
        "version": usuario.version,
        "ultimo_modelo_id": usuario.ultimo_modelo_id,
        "ultimo_modelo_nome": usuario.ultimo_modelo_nome,
        "ultimo_modelo_aplicado_em": usuario.ultimo_modelo_aplicado_em,
        "permissoes": configuracao(usuario),
        "acessos_por_nomeacao": acessos_por_nomeacao(usuario),
        "coordenacoes": [
            {"id": n.pk, "pastoral_id": n.pastoral_id, "modelo_nome": n.modelo_nome}
            for n in usuario.coordenacoes.all()
        ],
    }


def conferir_perda(request, alvo, dados, confirmou):
    if alvo.pk == request.user.pk and not any(p["codigo"] == "acessos.gerenciar" and p["permitido"] for p in dados):
        if not confirmou:
            raise ValidationError({"detail": "Confirme que você perderá o acesso à gestão.", "code": "confirmacao_perda_gestao"})


def versao_obrigatoria(dados, alvo):
    if "version" not in dados:
        raise ValidationError({"version": "Recarregue o registro antes de salvar."})
    conferir_versao(dados, alvo)


@extend_schema(responses=OpenApiTypes.OBJECT)
class CatalogoAcessosView(APIView):
    permission_classes = [IsAuthenticated, PodeGerirAcessos]

    def get(self, request):
        pessoas = Pessoa.objects.exclude(Q(usuario__is_superuser=True) | Q(anonimizado=True)).order_by("nome_completo")
        return Response(
            {
                "permissoes": catalogo(),
                "pastorais": list(Pastoral.objects.values("id", "nome")),
                "pessoas": list(pessoas.filter(usuario__isnull=True).values("id", "nome_completo")),
            }
        )


@extend_schema_view(
    list=extend_schema(operation_id="usuarios_listar", responses=OpenApiTypes.OBJECT),
    retrieve=extend_schema(operation_id="usuarios_consultar", responses=OpenApiTypes.OBJECT),
    create=extend_schema(request=ContaEntradaSerializer, responses=OpenApiTypes.OBJECT),
    partial_update=extend_schema(request=ContaEntradaSerializer, responses=OpenApiTypes.OBJECT),
    destroy=extend_schema(request=OpenApiTypes.OBJECT, responses={204: None}),
    atividade=extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT),
    aplicar_grupo=extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT),
)
class UsuarioViewSet(viewsets.GenericViewSet):
    queryset = Usuario.objects.filter(is_superuser=False)
    serializer_class = ContaEntradaSerializer
    permission_classes = [IsAuthenticated, PodeGerirAcessos]

    def objeto(self, pk):
        return get_object_or_404(Usuario.objects.select_for_update().select_related("pessoa"), pk=pk, is_superuser=False)

    def list(self, request):
        usuarios = Usuario.objects.filter(is_superuser=False).select_related("pessoa").prefetch_related("coordenacoes")
        return Response([conta_dados(u) for u in usuarios])

    @transaction.atomic
    def retrieve(self, request, pk=None):
        return Response(conta_dados(self.objeto(pk), detalhar=True))

    @transaction.atomic
    def create(self, request):
        s = ContaEntradaSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        dados = s.validated_data
        if "dados_pessoais" in dados or "pessoa_version" in dados:
            raise ValidationError({"detail": "Use pessoa para os dados do novo cadastro."})
        if not dados.get("email") or bool(dados.get("pessoa_id")) == bool(dados.get("pessoa")):
            raise ValidationError({"detail": "Informe e-mail e selecione uma Pessoa ou cadastre uma nova."})
        grupo = None
        if "grupo_id" in dados:
            if "permissoes" in dados:
                raise ValidationError({"detail": "Informe modelo ou permissões, de forma exclusiva."})
            grupo = get_object_or_404(GrupoModelo.objects.select_for_update(), pk=dados["grupo_id"])
        permissoes = normalizar(configuracao(grupo) if grupo else dados.get("permissoes", []))
        if dados.get("pessoa_id"):
            pessoa = get_object_or_404(Pessoa.objects.select_for_update(), pk=dados["pessoa_id"], anonimizado=False)
            if Usuario.objects.filter(pessoa=pessoa).exists():
                raise ValidationError({"pessoa_id": "Esta pessoa já possui conta."})
        else:
            pessoa = Pessoa.objects.create(**dados["pessoa"])
        try:
            with transaction.atomic():
                usuario = Usuario.objects.create_user(dados["email"], pessoa)
        except IntegrityError:
            raise ValidationError({"email": "Este e-mail já está em uso."}) from None
        substituir(usuario, permissoes)
        if grupo:
            usuario.ultimo_modelo = grupo
            usuario.ultimo_modelo_nome = grupo.nome
            usuario.ultimo_modelo_aplicado_em = timezone.now()
            usuario.save()
        transaction.on_commit(lambda: enviar_boas_vindas_usuario(usuario), robust=True)
        return Response(conta_dados(usuario), status=201)

    @transaction.atomic
    def partial_update(self, request, pk=None):
        alvo = self.objeto(pk)
        s = ContaEntradaSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        dados = s.validated_data
        versao_obrigatoria(dados, alvo)
        if "grupo_id" in dados:
            raise ValidationError({"grupo_id": "Use a aplicação de grupo com prévia para contas existentes."})
        if "pessoa" in dados or "pessoa_id" in dados:
            raise ValidationError({"pessoa": "O vínculo de uma conta existente não pode ser transferido."})
        if "permissoes" in dados:
            permissoes = normalizar(dados["permissoes"])
            conferir_perda(request, alvo, permissoes, dados["confirmar_perda_gestao"])
            substituir(alvo, permissoes)
        if "dados_pessoais" in dados:
            pessoa = get_object_or_404(Pessoa.objects.select_for_update(), pk=alvo.pessoa_id, anonimizado=False)
            if "pessoa_version" not in dados:
                raise ValidationError({"pessoa_version": "Recarregue os dados pessoais antes de salvar."})
            conferir_versao({"version": dados["pessoa_version"]}, pessoa)
            # Responsável pode afetar membros de várias pastorais, mesmo sem ser Membro.
            pastorais = Membro.objects.filter(responsavel_id=pessoa.pk).values_list("pastoral_id", flat=True).distinct()
            for pastoral_id in pastorais:
                exigir(request.user, "membros.editar", pastoral_id)
            membro = Membro.objects.filter(pk=pessoa.pk).first()
            if membro:
                # Dados de membro seguem a permissão operacional, não a gestão de contas.
                exigir(request.user, "membros.editar", membro.pastoral_id)
                pessoais = dict(dados["dados_pessoais"])
                pessoais["nome"] = pessoais.pop("nome_completo")
                validacao = MembroSerializer(membro, data=pessoais, partial=True, context={"request": request})
                validacao.is_valid(raise_exception=True)
                validacao.save()
            else:
                for campo, valor in dados["dados_pessoais"].items():
                    setattr(pessoa, campo, valor)
                pessoa.save()
            alvo.pessoa = Pessoa.objects.get(pk=pessoa.pk)
        email_anterior = None
        if "email" in dados:
            if Usuario.objects.filter(email__iexact=dados["email"]).exclude(pk=alvo.pk).exists():
                raise ValidationError({"email": "Este e-mail já está em uso."})
            novo = dados["email"].lower()
            if novo != alvo.email.lower():
                email_anterior = alvo.email
            alvo.email = novo
        try:
            with transaction.atomic():
                alvo.save()
        except IntegrityError:
            if "email" not in dados:
                raise
            raise ValidationError({"email": "Este e-mail já está em uso."}) from None
        if email_anterior:
            # O e-mail também recebe o código do segundo fator: avisa o endereço antigo
            # e encerra as sessões abertas e os dispositivos lembrados.
            encerrar_sessoes(alvo)
            nome = alvo.pessoa.nome_completo
            transaction.on_commit(lambda: enviar_aviso_troca_email(nome, email_anterior))
        return Response(conta_dados(alvo, detalhar=True))

    @transaction.atomic
    def destroy(self, request, pk=None):
        alvo = self.objeto(pk)
        self.proibir_propria(request, alvo)
        versao_obrigatoria(request.data, alvo)
        encerrar_sessoes(alvo)
        alvo.delete()
        return Response(status=204)

    @staticmethod
    def proibir_propria(request, alvo):
        if alvo.pk == request.user.pk:
            raise PermissionDenied("Você não pode desativar ou excluir a própria conta.")

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def atividade(self, request, pk=None):
        alvo = self.objeto(pk)
        ativo = request.data.get("conta_ativa")
        if type(ativo) is not bool:
            raise ValidationError({"conta_ativa": "Informe verdadeiro ou falso."})
        if not ativo:
            self.proibir_propria(request, alvo)
        versao_obrigatoria(request.data, alvo)
        alvo.conta_ativa = ativo
        alvo.save()
        if not ativo:
            encerrar_sessoes(alvo)
        return Response(conta_dados(alvo))

    @action(detail=True, methods=["post"], url_path="aplicar-grupo")
    @transaction.atomic
    def aplicar_grupo(self, request, pk=None):
        alvo = self.objeto(pk)
        grupo_id = request.data.get("grupo_id")
        if type(grupo_id) is not int or grupo_id <= 0:
            raise ValidationError({"grupo_id": "Informe um modelo válido."})
        grupo = get_object_or_404(GrupoModelo.objects.select_for_update(), pk=grupo_id)
        dados = configuracao(grupo)
        contexto = {"usuario": alvo.pk, "version": alvo.version, "grupo": grupo.pk, "grupo_version": grupo.version, "permissoes": dados}
        token = request.data.get("previa")
        if not token:
            return Response(
                {
                    "antes": configuracao(alvo),
                    "depois": dados,
                    "grupo_nome": grupo.nome,
                    "previa": signing.dumps(contexto, salt="aplicar-grupo"),
                }
            )
        try:
            anterior = signing.loads(token, salt="aplicar-grupo", max_age=600)
        except signing.BadSignature:
            raise ValidationError({"previa": "Prévia inválida ou expirada; gere novamente."}) from None
        if anterior != contexto:
            return Response({"detail": "Conta ou modelo alterados; gere nova prévia.", "code": "conflito_versao"}, status=409)
        normalizar(dados)
        conferir_perda(request, alvo, dados, request.data.get("confirmar_perda_gestao") is True)
        substituir(alvo, dados)
        alvo.ultimo_modelo = grupo
        alvo.ultimo_modelo_nome = grupo.nome
        alvo.ultimo_modelo_aplicado_em = timezone.now()
        alvo.save()
        return Response(conta_dados(alvo))


@extend_schema_view(
    list=extend_schema(responses=OpenApiTypes.OBJECT),
    create=extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT),
    partial_update=extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT),
    destroy=extend_schema(request=OpenApiTypes.OBJECT, responses={204: None}),
)
class GrupoViewSet(viewsets.GenericViewSet):
    queryset = GrupoModelo.objects.all()
    serializer_class = ContaEntradaSerializer
    permission_classes = [IsAuthenticated, PodeGerirAcessos]

    @staticmethod
    def dados(grupo):
        return {"id": grupo.pk, "nome": grupo.nome, "version": grupo.version, "permissoes": configuracao(grupo)}

    def list(self, request):
        return Response([self.dados(g) for g in GrupoModelo.objects.all()])

    @transaction.atomic
    def create(self, request):
        return self.gravar(request)

    @transaction.atomic
    def partial_update(self, request, pk=None):
        return self.gravar(request, get_object_or_404(GrupoModelo.objects.select_for_update(), pk=pk))

    def gravar(self, request, grupo=None):
        nome = request.data.get("nome")
        if not isinstance(nome, str) or not nome.strip() or len(nome.strip()) > 100:
            raise ValidationError({"nome": "Informe um nome com até 100 caracteres."})
        if GrupoModelo.objects.filter(nome__iexact=nome.strip()).exclude(pk=grupo.pk if grupo else None).exists():
            raise ValidationError({"nome": "Já existe modelo com este nome."})
        dados = normalizar(request.data.get("permissoes", []))
        novo = grupo is None
        if grupo:
            versao_obrigatoria(request.data, grupo)
            grupo.nome = nome.strip()
            grupo.save()
        else:
            grupo = GrupoModelo.objects.create(nome=nome.strip())
        substituir(grupo, dados)
        return Response(self.dados(grupo), status=201 if novo else 200)

    @transaction.atomic
    def destroy(self, request, pk=None):
        grupo = get_object_or_404(GrupoModelo.objects.select_for_update(), pk=pk)
        versao_obrigatoria(request.data, grupo)
        grupo.delete()
        return Response(status=204)
