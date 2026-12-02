"""Serializers de identidade institucional e comunidades/capelas."""

from rest_framework import serializers

from .models import Comunidade, ModeloPdf
from .services.instituicao import validar_cor_primaria


class InstituicaoPublicaSerializer(serializers.Serializer):
    sistema_nome = serializers.CharField()
    nome_curto = serializers.CharField()
    nome_completo = serializers.CharField()
    secretaria_label = serializers.CharField()
    secretaria_contato = serializers.CharField(allow_blank=True)
    lgpd_armazenamento_texto = serializers.CharField()
    cor_primaria = serializers.CharField()
    pdf_modelo = serializers.ChoiceField(choices=ModeloPdf.choices)
    tem_logo = serializers.BooleanField()
    logo_url = serializers.CharField(allow_blank=True)
    usa_comunidades = serializers.BooleanField()


class ConfiguracaoInstituicaoSerializer(InstituicaoPublicaSerializer):
    version = serializers.IntegerField(min_value=0, required=False)
    sistema_nome = serializers.CharField(max_length=100, trim_whitespace=True, allow_blank=False)
    nome_curto = serializers.CharField(max_length=100, trim_whitespace=True, allow_blank=False)
    nome_completo = serializers.CharField(max_length=200, trim_whitespace=True, allow_blank=False)
    secretaria_label = serializers.CharField(max_length=120, trim_whitespace=True, allow_blank=False)
    secretaria_contato = serializers.CharField(max_length=120, trim_whitespace=True, allow_blank=False)
    lgpd_armazenamento_texto = serializers.CharField(max_length=1000, trim_whitespace=True, allow_blank=False)
    cor_primaria = serializers.CharField(max_length=7, validators=[validar_cor_primaria])
    pdf_modelo = serializers.ChoiceField(choices=ModeloPdf.choices)
    tem_logo = serializers.BooleanField(read_only=True)
    logo_url = serializers.CharField(read_only=True, allow_blank=True)
    usa_comunidades = serializers.BooleanField(read_only=True)


class LogoUploadSerializer(serializers.Serializer):
    arquivo = serializers.FileField()


class ComunidadeSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(max_length=120, trim_whitespace=True)
    sigla = serializers.CharField(max_length=16, trim_whitespace=True)
    ativa = serializers.BooleanField(default=True, required=False)
    total_horarios = serializers.SerializerMethodField()
    total_missas = serializers.SerializerMethodField()

    class Meta:
        model = Comunidade
        fields = ["id", "nome", "sigla", "ativa", "version", "total_horarios", "total_missas"]
        read_only_fields = ["id", "version", "total_horarios", "total_missas"]
        validators = []

    def get_total_horarios(self, obj) -> int:
        total = getattr(obj, "total_horarios", None)
        return obj.horariosemanals.count() if total is None else total

    def get_total_missas(self, obj) -> int:
        total = getattr(obj, "total_missas", None)
        return obj.missas.count() if total is None else total

    def validate_nome(self, valor):
        nome = valor.strip()
        if not nome:
            raise serializers.ValidationError("Informe o nome da comunidade.")
        qs = Comunidade.objects.filter(nome__iexact=nome)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Já existe uma comunidade com esse nome.")
        return nome

    def validate_sigla(self, valor):
        sigla = valor.strip().upper()
        if not sigla:
            raise serializers.ValidationError("Informe a sigla da comunidade.")
        qs = Comunidade.objects.filter(sigla__iexact=sigla)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Já existe uma comunidade com essa sigla.")
        return sigla


class ComunidadeEscolhaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comunidade
        fields = ["id", "nome", "sigla"]
