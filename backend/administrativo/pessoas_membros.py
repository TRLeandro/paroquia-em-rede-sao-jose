"""Pessoas que podem receber filiação de membro sem criar outra identidade."""
from django.db.models import Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Membro, Pessoa
from .services.acessos import exigir, filtrar, pessoas_ocultas_ids, pode


def disponiveis(usuario):
    exigir(usuario, "membros.cadastrar")
    exigir(usuario, "acessos.gerenciar")
    # Não divulgar dados de responsáveis ligados a membros fora do alcance.
    membros = Membro.objects.all()
    visiveis = filtrar(membros, usuario, "membros.consultar") if pode(usuario, "membros.consultar") else membros.none()
    restritos = membros.exclude(pk__in=visiveis.values("pk")).exclude(responsavel_id=None).values("responsavel_id")
    return Pessoa.objects.filter(ativo=True, anonimizado=False, membro__isnull=True).exclude(
        Q(usuario__is_superuser=True) | Q(pk__in=restritos) | Q(pk__in=pessoas_ocultas_ids()))


class PessoaDisponivelSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pessoa
        fields = ["id", "nome_completo"]


class PessoaDisponivelDetalheSerializer(PessoaDisponivelSerializer):
    class Meta(PessoaDisponivelSerializer.Meta):
        fields = ["id", "nome_completo", "data_nascimento", "telefone", "version"]


class PessoasParaMembroView(APIView):
    @extend_schema(operation_id="membros_pessoas_disponiveis_listar", responses=PessoaDisponivelSerializer(many=True))
    def get(self, request):
        return Response(list(disponiveis(request.user).values("id", "nome_completo")))


class PessoaParaMembroView(APIView):
    @extend_schema(operation_id="membros_pessoa_disponivel_detalhar", responses=PessoaDisponivelDetalheSerializer)
    def get(self, request, pk):
        pessoa = get_object_or_404(disponiveis(request.user), pk=pk)
        return Response({"id": pessoa.pk, "nome_completo": pessoa.nome_completo,
            "data_nascimento": pessoa.data_nascimento, "telefone": pessoa.telefone, "version": pessoa.version})
