from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Pastoral, Usuario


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
