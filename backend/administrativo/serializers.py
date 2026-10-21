from datetime import date

from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Membro, Pastoral, Responsavel, StatusAprovacao, Usuario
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


class ResponsavelSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="nome_completo", max_length=150)
    telefone = serializers.CharField(max_length=20)

    class Meta:
        model = Responsavel
        fields = ["id", "nome", "telefone", "data_nascimento"]
        read_only_fields = ["id"]


class PastoralMembroSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pastoral
        fields = ["id", "nome"]


MENSAGEM_LGPD = "O consentimento LGPD é obrigatório."


class MembroSerializer(serializers.ModelSerializer):
    """Cadastro e edição de membro.

    ``consentimento_lgpd`` é o checkbox do termo: ao ser marcado, grava a data do
    consentimento no membro e no responsável (que consente pelo menor).
    """

    nome = serializers.CharField(source="nome_completo", max_length=150)
    pastoral = PastoralMembroSerializer(read_only=True)
    pastoral_id = serializers.PrimaryKeyRelatedField(
        queryset=Pastoral.objects.all(), source="pastoral", write_only=True,
    )
    responsavel = ResponsavelSerializer(required=False, allow_null=True)
    consentimento_lgpd = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = Membro
        fields = [
            "id", "nome", "data_nascimento", "telefone", "pastoral", "pastoral_id", "responsavel",
            "consentimento_lgpd", "data_consentimento_lgpd", "status_aprovacao", "ativo",
        ]
        read_only_fields = ["data_consentimento_lgpd", "status_aprovacao", "ativo"]

    def validate(self, attrs):
        nascimento = attrs.get("data_nascimento", getattr(self.instance, "data_nascimento", None))
        if nascimento is not None and nascimento > date.today():
            raise serializers.ValidationError({"data_nascimento": "A data de nascimento não pode estar no futuro."})

        consentiu = attrs.get("consentimento_lgpd") is True
        if (self.instance is None or self.instance.data_consentimento_lgpd is None) and not consentiu:
            raise serializers.ValidationError({"consentimento_lgpd": MENSAGEM_LGPD})

        if "responsavel" in attrs:
            responsavel = attrs["responsavel"]
        else:
            responsavel = self.instance.responsavel if self.instance is not None else None
        menor = nascimento is not None and calcular_idade(nascimento) < 18
        if menor and not responsavel:
            raise serializers.ValidationError({"responsavel": "Responsável legal é obrigatório para menores de 18 anos."})

        responsavel_novo = isinstance(attrs.get("responsavel"), dict) and (
            self.instance is None or self.instance.responsavel is None
        )
        if responsavel_novo and not consentiu:
            raise serializers.ValidationError({"consentimento_lgpd": MENSAGEM_LGPD})
        return attrs

    def _persistir_responsavel(self, instance, dados, agora):
        """Cria ou atualiza o responsável a partir dos dados aninhados."""
        if dados is serializers.empty:
            return instance.responsavel if instance else None
        if dados is None:
            return None
        responsavel = instance.responsavel if instance else None
        if responsavel is None:
            return Responsavel.objects.create(**dados, data_consentimento_lgpd=agora)
        for campo, valor in dados.items():
            setattr(responsavel, campo, valor)
        responsavel.save()
        return responsavel

    def create(self, validated_data):
        validated_data.pop("consentimento_lgpd", None)
        agora = timezone.now()
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(None, dados_responsavel, agora)
        validated_data["status_aprovacao"] = StatusAprovacao.PENDENTE
        validated_data["ativo"] = True
        validated_data["data_consentimento_lgpd"] = agora
        return Membro.objects.create(**validated_data)

    def update(self, instance, validated_data):
        consentiu = validated_data.pop("consentimento_lgpd", False)
        agora = timezone.now()
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(instance, dados_responsavel, agora)
        if consentiu and instance.data_consentimento_lgpd is None:
            validated_data["data_consentimento_lgpd"] = agora
        for campo, valor in validated_data.items():
            setattr(instance, campo, valor)
        instance.save()
        return instance


class ResponsavelResumoSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="nome_completo", read_only=True)

    class Meta:
        model = Responsavel
        fields = ["nome", "telefone"]


class MembroListagemSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="nome_completo", read_only=True)
    idade = serializers.SerializerMethodField()
    pastoral = serializers.CharField(source="pastoral.nome", read_only=True)
    responsavel = ResponsavelResumoSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Membro
        fields = ["id", "nome", "idade", "telefone", "pastoral", "status_aprovacao", "ativo", "responsavel"]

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
    APROVAR, RECUSAR = "APROVAR", "RECUSAR"

    acao = serializers.ChoiceField(choices=[APROVAR, RECUSAR])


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
