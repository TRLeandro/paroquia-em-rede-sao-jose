"""Delegação limitada a modelos autorizados, com concessões de origem independente."""

import hashlib
import json

from django.core import signing
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .acessos_views import PessoaContaSerializer
from .emails import enviar_boas_vindas_usuario
from .excecoes import conferir_versao
from .models import ConfiguracaoCoordenacao, GrupoModelo, Membro, NomeacaoCoordenacao, Pastoral, Pessoa, Usuario
from .services.acessos import alcance, configuracao, exigir, normalizar, pessoas_ocultas_ids, pode

SALT = "usuarios-modelos-previsao-v2"
BLOQUEADAS = {"acessos.gerenciar", "coordenacoes.gerenciar"}


def exigir_gestao(usuario):
    if not pode(usuario, "acessos.gerenciar"):
        exigir(usuario, "coordenacoes.gerenciar")


def pessoas_visiveis(usuario, qs):
    """Gestão completa vê todos. A simplificada vê quem já tem conta, pessoas sem vínculo
    de membro e os membros das pastorais em que pode consultar membros; membros de
    outras pastorais ficam ocultos."""
    qs = qs.exclude(pk__in=pessoas_ocultas_ids())
    if pode(usuario, "acessos.gerenciar"):
        return qs
    ids = alcance(usuario, "membros.consultar")
    if ids is None:
        return qs
    return qs.filter(Q(usuario__isnull=False) | Q(membro__isnull=True) | Q(membro__pastoral_id__in=ids))


def copiar_modelo(grupo):
    dados = [c for c in configuracao(grupo) if c["permitido"]]
    if any(c["codigo"] in BLOQUEADAS for c in dados):
        raise ValidationError({"detail": "O modelo não pode conceder gestão de acessos nem gestão de usuários em Membros."})
    return normalizar(dados)


class NomeacaoEntrada(serializers.Serializer):
    membro_id = serializers.IntegerField(min_value=1, required=False)
    pessoa_id = serializers.IntegerField(min_value=1, required=False)
    pessoa = PessoaContaSerializer(required=False)
    nomeacao_id = serializers.IntegerField(min_value=1, required=False)
    grupo_id = serializers.IntegerField(min_value=1)
    email = serializers.EmailField(required=False, allow_blank=True)
    previa = serializers.CharField(required=False)


    def validate(self, attrs):
        if "pastoral_id" in self.initial_data:
            raise serializers.ValidationError("O fluxo mudou. Recarregue e selecione apenas o modelo de grupo.")
        if sum(c in attrs for c in ("membro_id", "pessoa_id", "pessoa")) != 1:
            raise serializers.ValidationError("Selecione uma pessoa ou cadastre uma nova, de forma exclusiva.")
        return attrs


def preparar(request):
    entrada = NomeacaoEntrada(data=request.data)
    entrada.is_valid(raise_exception=True)
    dados = entrada.validated_data
    exigir_gestao(request.user)
    politica = get_object_or_404(ConfiguracaoCoordenacao.objects.select_for_update(), geral=True)
    grupo = get_object_or_404(GrupoModelo.objects.select_for_update(), pk=dados["grupo_id"])
    if not politica.modelos.filter(pk=grupo.pk).exists():
        raise PermissionDenied("Modelo não autorizado para a gestão simplificada.")
    pessoa = None
    identificador = dados.get("pessoa_id", dados.get("membro_id"))
    if identificador is not None:
        # Visibilidade conferida antes do bloqueio: FOR UPDATE não aceita os joins opcionais do filtro.
        if not pessoas_visiveis(request.user, Pessoa.objects).filter(pk=identificador).exists():
            from django.http import Http404

            raise Http404("Pessoa indisponível.")
        pessoa = get_object_or_404(Pessoa.objects.select_for_update(), pk=identificador, ativo=True, anonimizado=False)
        membro = Membro.objects.filter(pk=pessoa.pk).first()
        if "membro_id" in dados and membro is None:
            raise ValidationError({"detail": "Membro indisponível."})
        if membro and membro.status_aprovacao != "APROVADO":
            from django.http import Http404
            raise Http404("Pessoa indisponível.")
    usuario = Usuario.objects.select_for_update().filter(pessoa_id=pessoa.pk).first() if pessoa else None
    if usuario and (usuario.raiz or not usuario.is_active):
        raise PermissionDenied("Esta conta não pode receber acesso por esta tela.")
    if usuario and usuario.pk == request.user.pk:
        raise PermissionDenied("Você não pode conceder acesso a si mesmo por esta tela.")
    email = dados.get("email", "").strip().lower()
    if usuario and email and email != usuario.email:
        raise ValidationError({"detail": "Esta tela não altera o e-mail de contas existentes."})
    if not usuario and (not email or Usuario.objects.filter(email__iexact=email).exists()):
        raise ValidationError({"detail": "Informe um e-mail válido e disponível para a nova conta."})
    nomeacao = None
    if dados.get("nomeacao_id"):
        if usuario is None:
            raise ValidationError({"detail": "Concessão indisponível para esta pessoa."})
        nomeacao = get_object_or_404(NomeacaoCoordenacao.objects.select_for_update(), pk=dados["nomeacao_id"], usuario=usuario)
    elif usuario:
        nomeacao = NomeacaoCoordenacao.objects.filter(usuario=usuario, pastoral__isnull=True).first()
    permissoes = copiar_modelo(grupo)
    assinatura = {
        "operador": request.user.pk, "pessoa": pessoa.pk if pessoa else None,
        "pessoa_version": pessoa.version if pessoa else None,
        "nova_pessoa": hashlib.sha256(json.dumps(dados.get("pessoa", {}), sort_keys=True, default=str).encode()).hexdigest(),
        "nomeacao": nomeacao.pk if nomeacao else None, "grupo": grupo.pk, "grupo_version": grupo.version,
        "politica_version": politica.version, "usuario": usuario.pk if usuario else None,
        "usuario_version": usuario.version if usuario else None,
        "nomeacao_version": nomeacao.version if nomeacao else None, "email": email,
        "permissoes": permissoes,
    }
    return dados, None, grupo, pessoa, usuario, nomeacao, permissoes, assinatura


@extend_schema(responses=OpenApiTypes.OBJECT)
class CoordenacoesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        exigir_gestao(request.user)
        politica = get_object_or_404(ConfiguracaoCoordenacao.objects.prefetch_related("modelos"), geral=True)
        ocultas = pessoas_ocultas_ids()
        pessoas = pessoas_visiveis(request.user, Pessoa.objects).filter(ativo=True, anonimizado=False).filter(
            Q(membro__isnull=True) | Q(membro__status_aprovacao="APROVADO")
        ).exclude(usuario__is_superuser=True).select_related("usuario", "membro").order_by("nome_completo")
        candidatos = [
            {"id": p.pk, "nome": p.nome_completo,
             "pastoral_id": p.membro.pastoral_id if hasattr(p, "membro") else None,
             "tem_conta": hasattr(p, "usuario"), "conta_ativa": p.usuario.conta_ativa if hasattr(p, "usuario") else None}
            for p in pessoas
        ]
        return Response({
            "pode_configurar": pode(request.user, "acessos.gerenciar"),
            "pastorais": list(Pastoral.objects.values("id", "nome")),
            "configuracoes": [{"pastoral_id": None, "version": politica.version,
                               "modelos": [{"id": g.pk, "nome": g.nome} for g in politica.modelos.all()]}],
            "pessoas": candidatos,
            "membros": [p for p in candidatos if p["pastoral_id"] is not None],
            "nomeacoes": [
                {"id": n.pk, "version": n.version, "usuario_id": n.usuario_id,
                 "pessoa_id": n.usuario.pessoa_id, "membro_id": n.usuario.pessoa_id,
                 "nome": n.usuario.nome_completo, "pastoral_id": n.pastoral_id, "modelo_nome": n.modelo_nome}
                for n in NomeacaoCoordenacao.objects.filter(usuario__is_superuser=False).exclude(usuario__pessoa_id__in=ocultas)
                .select_related("usuario__pessoa").order_by("usuario__pessoa__nome_completo")
            ],
        })


@extend_schema(request=NomeacaoEntrada, responses=OpenApiTypes.OBJECT)
class PreviaCoordenacaoView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        dados, _, grupo, pessoa, usuario, _, permissoes, assinatura = preparar(request)
        return Response({
            "previa": signing.dumps(assinatura, salt=SALT), "nome": pessoa.nome_completo if pessoa else dados["pessoa"]["nome_completo"],
            "modelo_nome": grupo.nome, "cria_conta": usuario is None, "permissoes": permissoes,
        })


@extend_schema(request=NomeacaoEntrada, responses=OpenApiTypes.OBJECT)
class NomearCoordenacaoView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        dados, _, grupo, pessoa, usuario, nomeacao, permissoes, assinatura = preparar(request)
        try:
            anterior = signing.loads(dados.get("previa", ""), salt=SALT, max_age=300)
        except signing.BadSignature:
            raise ValidationError({"detail": "Prévia inválida ou expirada. Revise novamente."}) from None
        if anterior != assinatura:
            from rest_framework.exceptions import APIException
            erro = APIException("A configuração mudou. Gere uma nova prévia.")
            erro.status_code = 409
            raise erro
        if usuario is None:
            try:
                with transaction.atomic():
                    if pessoa is None:
                        pessoa = Pessoa.objects.create(**dados["pessoa"])
                    usuario = Usuario.objects.create_user(dados["email"].strip().lower(), pessoa)
            except IntegrityError:
                raise ValidationError({"detail": "A conta já foi criada ou o e-mail entrou em uso. Gere nova prévia."}) from None
            transaction.on_commit(lambda: enviar_boas_vindas_usuario(usuario))
        if nomeacao is None:
            nomeacao = NomeacaoCoordenacao(usuario=usuario, pastoral=None)
        nomeacao.modelo = grupo
        nomeacao.modelo_nome = grupo.nome
        nomeacao.permissoes = permissoes
        nomeacao.save()
        usuario.save()
        return Response({"detail": "Acesso concedido. Os demais acessos foram preservados."})


class RetirarEntrada(serializers.Serializer):
    version = serializers.IntegerField(min_value=0)


@extend_schema(request=RetirarEntrada, responses=OpenApiTypes.OBJECT)
class RetirarCoordenacaoView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        # Mesmo bloqueio de conta das gravações de acesso, sem alterar suas concessões diretas.
        exigir_gestao(request.user)
        referencia = get_object_or_404(NomeacaoCoordenacao, pk=pk)
        usuario = get_object_or_404(Usuario.objects.select_for_update(), pk=referencia.usuario_id, is_superuser=False)
        if usuario.pk == request.user.pk:
            raise PermissionDenied("Você não pode retirar o próprio acesso por esta tela.")
        nomeacao = get_object_or_404(NomeacaoCoordenacao.objects.select_for_update(), pk=pk)
        entrada = RetirarEntrada(data=request.data)
        entrada.is_valid(raise_exception=True)
        conferir_versao(entrada.validated_data, nomeacao)
        nomeacao.delete()
        usuario.save()
        return Response({"detail": "Acesso retirado. A conta e os outros acessos foram preservados."})


class ConfiguracaoEntrada(serializers.Serializer):
    version = serializers.IntegerField(min_value=0)
    grupos = serializers.ListField(child=serializers.IntegerField(min_value=1))


@extend_schema(request=ConfiguracaoEntrada, responses=OpenApiTypes.OBJECT)
class ConfigurarCoordenacaoView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def put(self, request, pk=None):
        exigir(request.user, "acessos.gerenciar")
        if pk is not None:
            raise ValidationError({"detail": "A configuração agora é única. Recarregue esta tela."})
        entrada = ConfiguracaoEntrada(data=request.data)
        entrada.is_valid(raise_exception=True)
        dados = entrada.validated_data
        politica = get_object_or_404(ConfiguracaoCoordenacao.objects.select_for_update(), geral=True)
        conferir_versao(dados, politica)
        grupos = list(GrupoModelo.objects.select_for_update().filter(pk__in=dados["grupos"]))
        if {g.pk for g in grupos} != set(dados["grupos"]):
            raise ValidationError({"detail": "Modelo inexistente."})
        for grupo in grupos:
            copiar_modelo(grupo)
        politica.save()
        politica.modelos.set(grupos)
        return Response({"version": politica.version, "detail": "Modelos autorizados atualizados."})
