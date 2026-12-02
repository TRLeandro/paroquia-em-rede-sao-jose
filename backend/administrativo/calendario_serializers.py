"""Representações HTTP do contrato do MVP."""
from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .models import (
    CelebracaoLiturgica,
    Comunidade,
    ConfiguracaoTipoMissa,
    EscalaMes,
    FuncaoPastoral,
    HorarioSemanal,
    Missa,
    Pastoral,
    VagasPastoral,
)


def tipo_padrao(dia_semana, hora):
    return "DOMINICAL" if dia_semana == 0 or dia_semana == 6 and hora.hour >= 17 else "COMUM"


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
    comunidade = serializers.IntegerField(min_value=1, required=False)


class VagaSerializer(serializers.ModelSerializer):
    pastoral_id = serializers.PrimaryKeyRelatedField(source="pastoral", queryset=Pastoral.objects.all())
    pastoral_nome = serializers.CharField(source="pastoral.nome", read_only=True)
    vagas = serializers.IntegerField(min_value=0)

    class Meta:
        model = VagasPastoral
        fields = ["pastoral_id", "pastoral_nome", "vagas"]


class CelebracaoSerializer(serializers.ModelSerializer):
    vagas = VagaSerializer(many=True, required=False)
    comunidade_id = serializers.PrimaryKeyRelatedField(
        source="comunidade", queryset=Comunidade.objects.all(), allow_null=True, required=False
    )
    comunidade_nome = serializers.CharField(source="comunidade.nome", read_only=True, allow_null=True)
    comunidade_sigla = serializers.CharField(source="comunidade.sigla", read_only=True, allow_null=True)

    def validate(self, attrs):
        comunidade = attrs.get("comunidade")
        if comunidade is not None and not comunidade.ativa:
            if self.instance is None or self.instance.comunidade_id != comunidade.pk:
                raise serializers.ValidationError({"comunidade_id": "Não é possível vincular uma comunidade inativa."})
        return super().validate(attrs)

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
    # Missa criada pela convocação de última hora (fora do calendário).
    ultima_hora = serializers.SerializerMethodField()
    # Celebração do calendário litúrgico escolhida (precisa ser do mesmo dia da missa).
    celebracao_id = serializers.PrimaryKeyRelatedField(
        source="celebracao", queryset=CelebracaoLiturgica.objects.all(), allow_null=True, required=False)

    class Meta:
        model = Missa
        fields = [
            "id",
            "escala_mes",
            "nome",
            "data",
            "cor_liturgica",
            "tipo_missa",
            "comunidade_id",
            "comunidade_nome",
            "comunidade_sigla",
            "vagas",
            "ultima_hora",
            "celebracao_id",
        ]

    def get_ultima_hora(self, obj) -> bool:
        valor = getattr(obj, "ultima_hora", None)
        if valor is None:
            valor = obj.escalacoes.filter(convocacao_direta=True).exists()
        return bool(valor)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        mes = attrs.get("escala_mes", getattr(self.instance, "escala_mes", None))
        data = attrs.get("data", getattr(self.instance, "data", None))
        if self.instance is None and data and "tipo_missa" not in attrs:
            local = timezone.localtime(data)
            attrs["tipo_missa"] = tipo_padrao((local.weekday() + 1) % 7, local.time())
        if mes and data:
            local = timezone.localtime(data)
            if (local.year, local.month) != (mes.ano, mes.mes):
                raise serializers.ValidationError("A missa deve pertencer ao mês da escala.")
        celebracao = attrs.get("celebracao", getattr(self.instance, "celebracao", None))
        dia = timezone.localtime(data).date() if data else None
        tipo = attrs.get("tipo_missa", getattr(self.instance, "tipo_missa", None))
        vigilia = dia and dia.weekday() == 5 and (
            tipo == "DOMINICAL" or tipo == "SOLENE" and celebracao and celebracao.tipo_missa == "SOLENE"
            and celebracao.data == dia + timedelta(days=1))
        dia_liturgico = dia + timedelta(days=1) if vigilia else dia
        if celebracao and data and celebracao.data != dia_liturgico:
            if "celebracao" in attrs:
                raise serializers.ValidationError({"celebracao_id": "A celebração é de outro dia litúrgico."})
            attrs["celebracao"] = None  # a missa mudou de dia: a celebração antiga deixa de valer
        elif celebracao:
            # Celebração do calendário escolhida: título e cor vêm dela (só a personalizada é livre).
            attrs["nome"], attrs["cor_liturgica"] = celebracao.nome, celebracao.cor_liturgica
        return attrs


class HorarioSerializer(CelebracaoSerializer):
    dia_semana = serializers.IntegerField(min_value=0, max_value=6)
    hora = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is None and "tipo_missa" not in attrs:
            attrs["tipo_missa"] = tipo_padrao(attrs["dia_semana"], attrs["hora"])
        return attrs

    class Meta:
        model = HorarioSemanal
        fields = [
            "id",
            "dia_semana",
            "hora",
            "nome",
            "cor_liturgica",
            "tipo_missa",
            "comunidade_id",
            "comunidade_nome",
            "comunidade_sigla",
            "vagas",
        ]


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
    # Função de cada convocado: {"<membro_id>": funcao_id}. Quem não aparece fica sem função.
    funcoes = serializers.DictField(
        child=serializers.IntegerField(min_value=1, allow_null=True), required=False, write_only=True)

    class Meta(MissaSerializer.Meta):
        fields = MissaSerializer.Meta.fields + ["membros", "funcoes"]

    def validate_funcoes(self, funcoes):
        if not all(str(k).isdigit() for k in funcoes):
            raise serializers.ValidationError("As chaves devem ser IDs de membros.")
        return {int(k): v for k, v in funcoes.items() if v}

    def validate_data(self, data):
        # Última hora é para o que ainda vai acontecer: de hoje em diante.
        if timezone.localtime(data).date() < timezone.localdate():
            raise serializers.ValidationError("A missa de última hora precisa ser de hoje em diante.")
        return data


class MissaPublicaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nome = serializers.CharField()
    data = serializers.DateTimeField()
    tipo_missa = serializers.CharField()
    comunidade_id = serializers.IntegerField(allow_null=True, required=False)
    comunidade_nome = serializers.CharField(allow_null=True, required=False)
    comunidade_sigla = serializers.CharField(allow_null=True, required=False)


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
    comunidade_id = serializers.IntegerField(allow_null=True, required=False)
    comunidade_nome = serializers.CharField(allow_null=True, required=False)
    comunidade_sigla = serializers.CharField(allow_null=True, required=False)


class CienciaRespostaSerializer(serializers.Serializer):
    membro_nome = serializers.CharField()
    missa = MissaCienciaSerializer()
    confirmado_em = serializers.DateTimeField(allow_null=True)


class CienciaMembroSerializer(serializers.Serializer):
    membro_id = serializers.IntegerField()
    nome = serializers.CharField()
    confirmado_em = serializers.DateTimeField(allow_null=True)
    # Função do convocado nesta missa (null = sem função).
    funcao = serializers.CharField(allow_null=True)


class FuncaoPastoralSerializer(serializers.ModelSerializer):
    pastoral_id = serializers.PrimaryKeyRelatedField(source="pastoral", queryset=Pastoral.objects.all())
    pastoral_nome = serializers.CharField(source="pastoral.nome", read_only=True)
    nome = serializers.CharField(max_length=60, trim_whitespace=True)
    total_escalacoes = serializers.SerializerMethodField()
    # Categorias de missa em que a função aparece (pelo menos uma).
    tipos_missa = serializers.ListField(
        child=serializers.ChoiceField(choices=["COMUM", "DOMINICAL", "SOLENE", "OUTRA"]), allow_empty=False, required=False)

    class Meta:
        model = FuncaoPastoral
        fields = ["id", "pastoral_id", "pastoral_nome", "nome", "tipos_missa", "version", "total_escalacoes"]
        read_only_fields = ["version"]

    @extend_schema_field(OpenApiTypes.INT)
    def get_total_escalacoes(self, funcao):
        total = getattr(funcao, "total_escalacoes", None)
        return funcao.escalacoes.count() if total is None else total

    def validate_tipos_missa(self, tipos):
        return [t for t in ("COMUM", "DOMINICAL", "SOLENE", "OUTRA") if t in set(tipos)]

    def validate(self, attrs):
        pastoral = attrs.get("pastoral", getattr(self.instance, "pastoral", None))
        nome = attrs.get("nome", getattr(self.instance, "nome", ""))
        if self.instance and pastoral != self.instance.pastoral:
            # Mudar de pastoral deixaria escalas antigas com função de outra pastoral.
            raise serializers.ValidationError({"pastoral_id": "Não é possível mover a função para outra pastoral."})
        mesma = FuncaoPastoral.objects.filter(pastoral=pastoral, nome__iexact=nome)
        if self.instance:
            mesma = mesma.exclude(pk=self.instance.pk)
        mesma = mesma.first()
        if mesma and mesma.ativa:
            raise serializers.ValidationError({"nome": "Essa pastoral já tem uma função com esse nome."})
        if mesma and self.instance:
            raise serializers.ValidationError(
                {"nome": "Há uma função excluída com esse nome. Adicione-a de novo para reativá-la."})
        return attrs

    def create(self, validated_data):
        # Recadastrar uma função excluída (arquivada) a reativa e mantém o histórico das escalas.
        arquivada = FuncaoPastoral.objects.filter(
            pastoral=validated_data["pastoral"], nome__iexact=validated_data["nome"], ativa=False).first()
        if arquivada is None:
            return super().create(validated_data)
        arquivada.nome = validated_data["nome"]
        arquivada.ativa = True
        if "tipos_missa" in validated_data:
            arquivada.tipos_missa = validated_data["tipos_missa"]
        arquivada.save(update_fields=["nome", "ativa", "tipos_missa", "data_atualizacao"])
        return arquivada


class DefinirFuncaoSerializer(serializers.Serializer):
    funcao_id = serializers.IntegerField(allow_null=True)


class MembroEscalaSerializer(serializers.Serializer):
    membro_id = serializers.IntegerField()
    nome = serializers.CharField()
    # Só nos escalados: pastoral do servidor e função na missa (null = sem função definida).
    pastoral_id = serializers.IntegerField(required=False)
    funcao_id = serializers.IntegerField(allow_null=True, required=False)
    funcao = serializers.CharField(allow_null=True, required=False)

    def to_representation(self, instance):
        # Campos opcionais só aparecem quando vieram no dado (ex.: função só nos escalados).
        dados = super().to_representation(instance)
        return {k: v for k, v in dados.items() if k in ("membro_id", "nome") or k in instance}
    # Só nos escalados de missa de última hora: quando o membro deu ciência (null = aguardando).
    confirmado_em = serializers.DateTimeField(allow_null=True, required=False)


class VagaRespostaSerializer(serializers.Serializer):
    pastoral_id = serializers.IntegerField()
    pastoral_nome = serializers.CharField()
    vagas = serializers.IntegerField()


class MissaEscalaSerializer(MissaPublicaSerializer):
    vagas = VagaRespostaSerializer(many=True)
    ultima_hora = serializers.BooleanField(default=False)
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


class CelebracaoLiturgicaSerializer(serializers.ModelSerializer):
    class Meta:
        model = CelebracaoLiturgica
        fields = ["id", "data", "nome", "cor_liturgica", "grau", "tipo_missa", "padrao"]


class CalendarioLiturgicoFiltroSerializer(serializers.Serializer):
    ano = serializers.IntegerField(min_value=2000, max_value=2100)
    mes = serializers.IntegerField(min_value=1, max_value=12, required=False)


class ImportarCalendarioSerializer(serializers.Serializer):
    arquivo = serializers.FileField()
    confirmar = serializers.BooleanField(default=False)
