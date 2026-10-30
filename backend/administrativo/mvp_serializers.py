"""Representações HTTP do contrato do MVP."""
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import ConfiguracaoTipoMissa, EscalaMes, HorarioSemanal, Missa, Pastoral, VagasPastoral


class EscalaMesSerializer(serializers.ModelSerializer):
    ano = serializers.IntegerField(min_value=1, max_value=9999)
    mes = serializers.IntegerField(min_value=1, max_value=12)

    class Meta:
        model = EscalaMes
        fields = ["id", "ano", "mes", "status_calendario", "status_escala", "inicio_coleta", "fim_coleta"]
        read_only_fields = ["id", "status_calendario", "status_escala", "inicio_coleta", "fim_coleta"]
        validators = []  # A unicidade é traduzida em 409 pela view, inclusive em concorrência.


class FiltroSerializer(serializers.Serializer):
    ano = serializers.IntegerField(min_value=1, max_value=9999, required=False)
    mes = serializers.IntegerField(min_value=1, max_value=12, required=False)
    escala_mes = serializers.IntegerField(min_value=1, required=False)
    pastoral = serializers.IntegerField(min_value=1, required=False)


class VagaSerializer(serializers.ModelSerializer):
    pastoral_id = serializers.PrimaryKeyRelatedField(source="pastoral", queryset=Pastoral.objects.all())
    pastoral_nome = serializers.CharField(source="pastoral.nome", read_only=True)
    vagas = serializers.IntegerField(min_value=0)

    class Meta:
        model = VagasPastoral
        fields = ["pastoral_id", "pastoral_nome", "vagas"]


class CelebracaoSerializer(serializers.ModelSerializer):
    vagas = VagaSerializer(many=True, required=False)

    def validate_vagas(self, vagas):
        ids = [v["pastoral"].pk for v in vagas]
        if len(set(ids)) != len(ids):
            raise serializers.ValidationError("Pastoral repetida.")
        return vagas

    @transaction.atomic
    def create(self, validated_data):
        vagas = validated_data.pop("vagas", None)
        objeto = super().create(validated_data)
        if vagas is None:
            vagas = [{"pastoral": c.pastoral, "vagas": c.quantidade_membros_sugerida}
                     for c in ConfiguracaoTipoMissa.objects.filter(tipo_missa=objeto.tipo_missa)]
        self.gravar_vagas(objeto, vagas)
        return objeto

    @transaction.atomic
    def update(self, instance, validated_data):
        vagas = validated_data.pop("vagas", None)
        objeto = super().update(instance, validated_data)
        if vagas is not None:
            objeto.vagas.all().delete()
            self.gravar_vagas(objeto, vagas)
        return objeto

    def gravar_vagas(self, objeto, vagas):
        campo = "missa" if isinstance(objeto, Missa) else "horario"
        for vaga in vagas:
            VagasPastoral.objects.create(**{campo: objeto}, **vaga)


class MissaSerializer(CelebracaoSerializer):
    class Meta:
        model = Missa
        fields = ["id", "escala_mes", "nome", "data", "cor_liturgica", "tipo_missa", "vagas"]

    def validate(self, attrs):
        mes = attrs.get("escala_mes", getattr(self.instance, "escala_mes", None))
        data = attrs.get("data", getattr(self.instance, "data", None))
        if mes and data:
            local = timezone.localtime(data)
            if (local.year, local.month) != (mes.ano, mes.mes):
                raise serializers.ValidationError("A missa deve pertencer ao mês da escala.")
        return attrs


class HorarioSerializer(CelebracaoSerializer):
    dia_semana = serializers.IntegerField(min_value=0, max_value=6)
    hora = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])

    class Meta:
        model = HorarioSemanal
        fields = ["id", "dia_semana", "hora", "nome", "cor_liturgica", "tipo_missa", "vagas"]


class ColetaSerializer(serializers.Serializer):
    fim_coleta = serializers.DateTimeField()

    def validate_fim_coleta(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Informe um prazo futuro.")
        return value


class SelecoesSerializer(serializers.Serializer):
    missas = serializers.ListField(child=serializers.IntegerField(min_value=1), allow_empty=True)


class EscalacaoSerializer(serializers.Serializer):
    membro_id = serializers.IntegerField(min_value=1)


class UltimaHoraSerializer(MissaSerializer):
    membros = serializers.ListField(child=serializers.IntegerField(min_value=1), allow_empty=False, write_only=True)

    class Meta(MissaSerializer.Meta):
        fields = MissaSerializer.Meta.fields + ["membros"]


class MissaPublicaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nome = serializers.CharField()
    data = serializers.DateTimeField()
    tipo_missa = serializers.CharField()


class DisponibilidadeRespostaSerializer(serializers.Serializer):
    membro_nome = serializers.CharField()
    pastoral_nome = serializers.CharField()
    mes = serializers.IntegerField()
    ano = serializers.IntegerField()
    fim_coleta = serializers.DateTimeField()
    missas = MissaPublicaSerializer(many=True)
    selecionadas = serializers.ListField(child=serializers.IntegerField())


class MissaCienciaSerializer(serializers.Serializer):
    nome = serializers.CharField()
    data = serializers.DateTimeField()


class CienciaRespostaSerializer(serializers.Serializer):
    membro_nome = serializers.CharField()
    missa = MissaCienciaSerializer()
    confirmado_em = serializers.DateTimeField(allow_null=True)


class CienciaMembroSerializer(serializers.Serializer):
    membro_id = serializers.IntegerField()
    nome = serializers.CharField()
    confirmado_em = serializers.DateTimeField(allow_null=True)


class MembroEscalaSerializer(serializers.Serializer):
    membro_id = serializers.IntegerField()
    nome = serializers.CharField()


class VagaRespostaSerializer(serializers.Serializer):
    pastoral_id = serializers.IntegerField()
    pastoral_nome = serializers.CharField()
    vagas = serializers.IntegerField()


class MissaEscalaSerializer(MissaPublicaSerializer):
    vagas = VagaRespostaSerializer(many=True)
    escalados = MembroEscalaSerializer(many=True)
    disponiveis = MembroEscalaSerializer(many=True)
    outros = MembroEscalaSerializer(many=True)


class EscalaRespostaSerializer(serializers.Serializer):
    status_escala = serializers.CharField()
    missas = MissaEscalaSerializer(many=True)


class PastoralContagemSerializer(serializers.Serializer):
    pastoral_id = serializers.IntegerField()
    pastoral_nome = serializers.CharField()
    total = serializers.IntegerField()


class DashboardRespostaSerializer(serializers.Serializer):
    membros_por_pastoral = PastoralContagemSerializer(many=True)
    status_escala = serializers.CharField(allow_null=True)
    status_calendario = serializers.CharField(allow_null=True)
    disponibilidades_respondidas = serializers.IntegerField()
    total_convocados = serializers.IntegerField()
    missas_com_vagas_abertas = serializers.IntegerField()


class GeracaoRespostaSerializer(serializers.Serializer):
    criadas = serializers.IntegerField()
    mantidas = serializers.ListField(child=serializers.CharField())
