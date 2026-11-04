from datetime import date

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Membro, Pastoral, Perfil, Pessoa, Responsavel, StatusAprovacao, Usuario
from .utils import calcular_idade


class UsuarioLogadoSerializer(serializers.ModelSerializer):
    nome_completo = serializers.CharField(source="pessoa.nome_completo", read_only=True)
    pastoral_id = serializers.IntegerField(read_only=True, allow_null=True)
    pastoral_nome = serializers.CharField(source="pastoral.nome", read_only=True, allow_null=True)
    precisa_aceitar_lgpd = serializers.SerializerMethodField()

    class Meta:
        model = Usuario
        fields = ["id", "nome_completo", "email", "perfis", "pastoral_id", "pastoral_nome", "precisa_aceitar_lgpd"]

    def get_precisa_aceitar_lgpd(self, usuario) -> bool:
        from .lgpd import precisa_aceitar
        return precisa_aceitar(usuario)


class PessoaPerfilSerializer(serializers.ModelSerializer):
    """Item da tela de Perfis de acesso: a pessoa e o login dela (``null`` se não tiver)."""

    usuario = UsuarioLogadoSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Pessoa
        fields = ["id", "nome_completo", "ativo", "usuario"]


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
        if settings.MFA_EMAIL:
            from .mfa import iniciar
            return iniciar(self.user)
        dados["user"] = UsuarioLogadoSerializer(self.user).data
        return dados

    @classmethod
    def emitir(cls, usuario):
        """Tokens + usuário, depois do segundo fator."""
        refresh = cls.get_token(usuario)
        return {"refresh": str(refresh), "access": str(refresh.access_token),
                "user": UsuarioLogadoSerializer(usuario).data}


class RecuperarSenhaSerializer(serializers.Serializer):
    email = serializers.EmailField()


class DefinirSenhaSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class PastoralSerializer(serializers.ModelSerializer):
    """Pastoral com as contagens que a tela de Configurações mostra antes de excluir.

    ``version`` é só leitura aqui; a view confere o ``version`` enviado no corpo (409).
    """

    nome = serializers.CharField(max_length=100, trim_whitespace=True)
    total_membros = serializers.SerializerMethodField()
    total_funcoes = serializers.SerializerMethodField()

    class Meta:
        model = Pastoral
        fields = ["id", "nome", "data_cadastro", "data_atualizacao", "version", "total_membros", "total_funcoes"]
        read_only_fields = ["id", "data_cadastro", "data_atualizacao", "version"]

    @extend_schema_field(OpenApiTypes.INT)
    def get_total_membros(self, pastoral):
        total = getattr(pastoral, "total_membros", None)
        return pastoral.membros.count() if total is None else total

    @extend_schema_field(OpenApiTypes.INT)
    def get_total_funcoes(self, pastoral):
        total = getattr(pastoral, "total_funcoes", None)
        return pastoral.funcoes.filter(ativa=True).count() if total is None else total

    def validate_nome(self, nome):
        repetida = Pastoral.objects.filter(nome__iexact=nome)
        if self.instance:
            repetida = repetida.exclude(pk=self.instance.pk)
        if repetida.exists():
            raise serializers.ValidationError("Já existe uma pastoral com esse nome.")
        return nome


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


class MembroSerializer(serializers.ModelSerializer):
    """Cadastro e edição de membro.

    O cadastro não trata de LGPD: ``data_consentimento_lgpd`` nasce vazia e é
    preenchida quando o próprio membro (ou o responsável, se menor) aceita o termo
    no Magic Link (#S4-BE-04).

    Telefone: adulto precisa do telefone do membro; menor precisa do telefone do
    responsável, e o do membro é opcional.
    """

    nome = serializers.CharField(source="nome_completo", max_length=150)
    pastoral = PastoralMembroSerializer(read_only=True)
    pastoral_id = serializers.PrimaryKeyRelatedField(
        queryset=Pastoral.objects.all(), source="pastoral", write_only=True,
    )
    responsavel = ResponsavelSerializer(required=False, allow_null=True)

    class Meta:
        model = Membro
        fields = [
            "id", "nome", "data_nascimento", "telefone", "pastoral", "pastoral_id", "responsavel",
            "data_consentimento_lgpd", "status_aprovacao", "ativo", "anonimizar_em", "anonimizado",
        ]
        read_only_fields = ["data_consentimento_lgpd", "status_aprovacao", "ativo", "anonimizar_em", "anonimizado"]

    def validate(self, attrs):
        nascimento = attrs.get("data_nascimento", getattr(self.instance, "data_nascimento", None))
        if nascimento is not None and nascimento > date.today():
            raise serializers.ValidationError({"data_nascimento": "A data de nascimento não pode estar no futuro."})
        menor = nascimento is not None and calcular_idade(nascimento) < 18

        if "responsavel" in attrs:
            responsavel = attrs["responsavel"]
        else:
            responsavel = self.instance.responsavel if self.instance is not None else None
        if menor and not responsavel:
            raise serializers.ValidationError({"responsavel": "Responsável legal é obrigatório para menores de 18 anos."})

        telefone = attrs.get("telefone", getattr(self.instance, "telefone", ""))
        if not menor and not (telefone or "").strip():
            raise serializers.ValidationError({"telefone": "O telefone é obrigatório para maiores de 18 anos."})
        return attrs

    def _persistir_responsavel(self, instance, dados):
        """Cria ou atualiza o responsável a partir dos dados aninhados."""
        if dados is serializers.empty:
            return instance.responsavel if instance else None
        if dados is None:
            return None
        responsavel = instance.responsavel if instance else None
        if responsavel is None:
            return Responsavel.objects.create(**dados)
        for campo, valor in dados.items():
            setattr(responsavel, campo, valor)
        responsavel.save()
        return responsavel

    def create(self, validated_data):
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(None, dados_responsavel)
        # Cadastro do Coordenador vai para homologação; Pároco e Admin já homologam ao cadastrar.
        request = self.context.get("request")
        autor = getattr(request, "user", None)
        homologa = bool(autor and autor.is_authenticated and autor.tem_perfil(Perfil.ADMINISTRADOR, Perfil.PAROCO))
        validated_data["status_aprovacao"] = StatusAprovacao.APROVADO if homologa else StatusAprovacao.PENDENTE
        validated_data["ativo"] = True
        membro = Membro.objects.create(**validated_data)
        from .lgpd import agendar_link
        agendar_link(membro)
        return membro

    def update(self, instance, validated_data):
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(instance, dados_responsavel)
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
    # Sem o termo aceito o membro não pode ser escalado nem convocado.
    lgpd_aceito = serializers.SerializerMethodField()

    class Meta:
        model = Membro
        fields = ["id", "nome", "idade", "telefone", "pastoral", "status_aprovacao", "ativo", "responsavel",
                  "anonimizar_em", "anonimizado", "lgpd_aceito"]

    def get_lgpd_aceito(self, membro) -> bool:
        return membro.data_consentimento_lgpd is not None

    def get_idade(self, membro) -> int:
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
