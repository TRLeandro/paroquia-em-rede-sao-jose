from datetime import date

from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Membro, Pastoral, ResponsavelLegal, Usuario
from .utils import calcular_idade


class UsuarioLogadoSerializer(serializers.ModelSerializer):
    nome_completo = serializers.CharField(source="pessoa.nome_completo", read_only=True)
    pastoral_id = serializers.IntegerField(read_only=True, allow_null=True)

    class Meta:
        model = Usuario
        fields = ["id", "nome_completo", "email", "perfis", "pastoral_id"]


class LoginSerializer(TokenObtainPairSerializer):
    """Login por e-mail. Além de access/refresh, devolve os dados do usuário."""

    default_error_messages = {"no_active_account": "E-mail ou senha inválidos."}

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["perfis"] = list(user.perfis)
        token["pastoral_id"] = user.pastoral_id
        return token

    def validate(self, attrs):
        dados = super().validate(attrs)
        dados["user"] = UsuarioLogadoSerializer(self.user).data
        return dados


class RecuperarSenhaSerializer(serializers.Serializer):
    email = serializers.EmailField()


class DefinirSenhaSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class PastoralSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pastoral
        fields = ["id", "nome", "data_cadastro", "data_atualizacao", "version"]
        read_only_fields = ["id", "data_cadastro", "data_atualizacao", "version"]


class ResponsavelLegalSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResponsavelLegal
        fields = ["id", "nome", "grau_parentesco", "telefone", "documento"]
        read_only_fields = ["id"]


class PastoralMembroSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pastoral
        fields = ["id", "nome"]


class MembroSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="nome_completo")
    pastoral = PastoralMembroSerializer(read_only=True)
    pastoral_id = serializers.PrimaryKeyRelatedField(
        queryset=Pastoral.objects.all(), source="pastoral", write_only=True,
    )
    responsavel = ResponsavelLegalSerializer(required=False, allow_null=True)
    is_menor = serializers.BooleanField(write_only=True, required=False)
    status = serializers.CharField(read_only=True)
    homologado_por = serializers.CharField(source="homologado_por.pessoa.nome_completo", read_only=True)
    homologado_em = serializers.DateTimeField(read_only=True)

    class Meta:
        model = Membro
        fields = [
            "id", "nome", "data_nascimento", "telefone", "pastoral", "pastoral_id",
            "responsavel", "is_menor", "consentimento_lgpd", "status",
            "homologado_por", "homologado_em", "motivo_reprovacao", "motivo_desativacao",
        ]
        read_only_fields = ["motivo_reprovacao", "motivo_desativacao"]

    def validate(self, attrs):
        nascimento = attrs.get("data_nascimento", getattr(self.instance, "data_nascimento", None))
        if nascimento is not None and nascimento > date.today():
            raise serializers.ValidationError({"data_nascimento": "A data de nascimento não pode estar no futuro."})

        menor = nascimento is not None and calcular_idade(nascimento) < 18
        responsavel = attrs.get("responsavel", serializers.empty)
        if self.instance is not None and responsavel is serializers.empty:
            responsavel_atual = self.instance.responsavel
            responsavel = (
                {"id": responsavel_atual.pk} if responsavel_atual is not None else None
            )
        if menor and (responsavel is serializers.empty or responsavel is None):
            raise serializers.ValidationError({"responsavel": "Responsável legal é obrigatório para menores de 18 anos."})
        if menor and attrs.get("consentimento_lgpd", getattr(self.instance, "consentimento_lgpd", False)) is not True:
            raise serializers.ValidationError({"consentimento_lgpd": "O consentimento LGPD é obrigatório para menores de 18 anos."})
        return attrs

    def _persistir_responsavel(self, instance, dados):
        if dados is serializers.empty:
            return instance.responsavel if instance else None
        if dados is None:
            return None
        responsavel = instance.responsavel if instance else None
        if responsavel is None:
            return ResponsavelLegal.objects.create(**dados)
        for campo, valor in dados.items():
            setattr(responsavel, campo, valor)
        responsavel.save()
        return responsavel

    def create(self, validated_data):
        validated_data.pop("is_menor", None)
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(None, dados_responsavel)
        validated_data["status"] = "PENDENTE"
        validated_data["ativo"] = True
        return Membro.objects.create(**validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("is_menor", None)
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(instance, dados_responsavel)
        for campo, valor in validated_data.items():
            setattr(instance, campo, valor)
        instance.save()
        return instance


class ResponsavelResumoSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResponsavelLegal
        fields = ["nome", "telefone"]


class MembroListagemSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="nome_completo", read_only=True)
    idade = serializers.SerializerMethodField()
    pastoral = serializers.CharField(source="pastoral.nome", read_only=True)
    responsavel = ResponsavelResumoSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Membro
        fields = ["id", "nome", "idade", "telefone", "pastoral", "status", "responsavel"]

    def get_idade(self, membro):
        return calcular_idade(membro.data_nascimento)


class EnviarAvisoSerializer(serializers.Serializer):
    mensagem = serializers.CharField(
        trim_whitespace=True,
        error_messages={
            "blank": "Por favor, informe o conteúdo do aviso antes de enviar.",
            "required": "Por favor, informe o conteúdo do aviso antes de enviar.",
        },
    )


class HomologarMembroSerializer(serializers.Serializer):
    acao = serializers.ChoiceField(choices=["APROVAR", "REPROVAR"])
    motivo = serializers.CharField(required=False, allow_blank=False, trim_whitespace=True)

    def validate(self, attrs):
        if attrs["acao"] == "REPROVAR" and not attrs.get("motivo"):
            raise serializers.ValidationError({"motivo": "Informe o motivo da reprovação."})
        return attrs


class DesativarMembroSerializer(serializers.Serializer):
    motivo = serializers.CharField(allow_blank=False, trim_whitespace=True)


class AlterarPerfilSerializer(serializers.Serializer):
    PROMOVER, REBAIXAR = "PROMOVER", "REBAIXAR"

    acao = serializers.ChoiceField(choices=[PROMOVER, REBAIXAR])
    pastoral_id = serializers.PrimaryKeyRelatedField(
        queryset=Pastoral.objects.all(), source="pastoral", required=False, allow_null=True,
    )
    email = serializers.EmailField(required=False)

    def validate(self, attrs):
        if attrs["acao"] == self.PROMOVER and not attrs.get("pastoral"):
            raise serializers.ValidationError({"pastoral_id": "Informe a pastoral que a pessoa vai coordenar."})
        return attrs


def validar_senha(password, usuario):
    """Aplica os validadores de senha do Django (AUTH_PASSWORD_VALIDATORS)."""
    try:
        validate_password(password, usuario)
    except Exception as exc:  # django.core.exceptions.ValidationError
        raise serializers.ValidationError({"password": list(getattr(exc, "messages", [str(exc)]))}) from None
