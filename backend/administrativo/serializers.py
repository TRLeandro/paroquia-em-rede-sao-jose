from datetime import date

from django.contrib.auth.password_validation import validate_password
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .models import FuncaoPastoral, Membro, Pastoral, Pessoa, Responsavel, StatusAprovacao, Usuario
from .utils import calcular_idade


class UsuarioLogadoSerializer(serializers.ModelSerializer):
    nome_completo = serializers.CharField(source="pessoa.nome_completo", read_only=True)
    pessoa_id = serializers.IntegerField(read_only=True)
    raiz = serializers.BooleanField(read_only=True)
    permissoes = serializers.SerializerMethodField()
    precisa_aceitar_lgpd = serializers.SerializerMethodField()
    whatsapp_modo = serializers.SerializerMethodField()

    class Meta:
        model = Usuario
        fields = [
            "id", "pessoa_id", "nome_completo", "email", "raiz", "conta_ativa",
            "permissoes", "precisa_aceitar_lgpd", "whatsapp_modo",
        ]

    @extend_schema_field(serializers.ListField(child=serializers.DictField()))
    def get_permissoes(self, usuario):
        from .services.acessos import configuracao_efetiva
        return configuracao_efetiva(usuario)

    def get_precisa_aceitar_lgpd(self, usuario) -> bool:
        from .lgpd import precisa_aceitar
        return precisa_aceitar(usuario)

    def get_whatsapp_modo(self, usuario) -> str:
        from .services import whatsapp
        return whatsapp.modo_whatsapp()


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
    data_nascimento = serializers.DateField(required=True, allow_null=False)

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

    nome = serializers.CharField(source="nome_completo", max_length=150, required=False)
    pastoral = PastoralMembroSerializer(read_only=True)
    pastoral_id = serializers.PrimaryKeyRelatedField(
        queryset=Pastoral.objects.all(), source="pastoral", write_only=True,
    )
    responsavel = ResponsavelSerializer(required=False, allow_null=True)
    pessoa_id = serializers.IntegerField(required=False, min_value=1, write_only=True)
    pessoa_version = serializers.IntegerField(required=False, min_value=0, write_only=True)
    # Funções que o membro sabe exercer; editadas no perfil (PATCH .../habilidades/).
    habilidades = serializers.PrimaryKeyRelatedField(many=True, read_only=True)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        dados = getattr(self, "initial_data", {})
        existente = hasattr(dados, "get") and dados.get("pessoa_id") is not None
        if not existente and not self.partial:
            # Manter também a coleção de erros por campo do cadastro original.
            self.fields["nome"].required = True
            self.fields["data_nascimento"].required = True
            self.fields["data_nascimento"].allow_null = False

    class Meta:
        model = Membro
        extra_kwargs = {"data_nascimento": {"required": False}}
        fields = [
            "id", "nome", "data_nascimento", "telefone", "pastoral", "pastoral_id", "responsavel",
            "data_consentimento_lgpd", "status_aprovacao", "ativo", "anonimizar_em", "anonimizado",
            "pessoa_id", "pessoa_version", "habilidades", "version",
        ]
        read_only_fields = ["data_consentimento_lgpd", "status_aprovacao", "ativo", "anonimizar_em", "anonimizado", "version"]

    def validate(self, attrs):
        if "pessoa_id" in attrs:
            if self.instance is not None:
                raise serializers.ValidationError("O vínculo de Pessoa não pode ser transferido.")
            from django.shortcuts import get_object_or_404

            from .excecoes import conferir_versao
            from .pessoas_membros import disponiveis
            pessoa = get_object_or_404(disponiveis(self.context["request"].user), pk=attrs["pessoa_id"])
            if "pessoa_version" not in attrs:
                raise serializers.ValidationError({"pessoa_version": "Selecione novamente a Pessoa."})
            conferir_versao({"version": attrs["pessoa_version"]}, pessoa)
            if (("nome_completo" in attrs and attrs["nome_completo"] != pessoa.nome_completo) or
                ("data_nascimento" in attrs and attrs["data_nascimento"] != pessoa.data_nascimento)):
                raise serializers.ValidationError("Os dados pessoais devem corresponder à Pessoa selecionada.")
            attrs["nome_completo"] = pessoa.nome_completo
            attrs["data_nascimento"] = pessoa.data_nascimento
            if pessoa.telefone:
                def digitos(valor):
                    return "".join(c for c in valor if c.isdigit())
                if "telefone" in attrs and digitos(attrs["telefone"]) != digitos(pessoa.telefone):
                    raise serializers.ValidationError("O telefone existente deve ser preservado.")
                attrs["telefone"] = pessoa.telefone
            elif attrs.get("telefone"):
                from .services.acessos import exigir
                for pastoral in Membro.objects.filter(responsavel_id=pessoa.pk).values_list("pastoral_id", flat=True).distinct():
                    exigir(self.context["request"].user, "membros.editar", pastoral)
        elif "pessoa_version" in attrs:
            raise serializers.ValidationError("Selecione uma Pessoa para informar sua versão.")
        if "pessoa_id" not in attrs and not self.partial:
            faltantes = {
                campo: "Este campo é obrigatório."
                for campo in ("nome_completo", "data_nascimento")
                if attrs.get(campo) is None
            }
            if faltantes:
                if "nome_completo" in faltantes:
                    faltantes["nome"] = faltantes.pop("nome_completo")
                raise serializers.ValidationError(faltantes)
        nascimento = attrs.get("data_nascimento", getattr(self.instance, "data_nascimento", None))
        if nascimento is not None and nascimento > date.today():
            raise serializers.ValidationError({"data_nascimento": "A data de nascimento não pode estar no futuro."})
        idade = calcular_idade(nascimento)
        menor = idade is not None and idade < 18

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
        pessoa_id = validated_data.pop("pessoa_id", None)
        pessoa_version = validated_data.pop("pessoa_version", None)
        pessoa = None
        if pessoa_id is not None:
            from django.shortcuts import get_object_or_404

            from .excecoes import conferir_versao
            from .pessoas_membros import disponiveis
            pessoa = get_object_or_404(Pessoa.objects.select_for_update(), pk=pessoa_id)
            conferir_versao({"version": pessoa_version}, pessoa)
            get_object_or_404(disponiveis(self.context["request"].user), pk=pessoa_id)
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(None, dados_responsavel)
        # Cadastro do Coordenador vai para homologação; Pároco e Admin já homologam ao cadastrar.
        request = self.context.get("request")
        autor = getattr(request, "user", None)
        homologa = bool(autor and autor.is_authenticated and autor.pode("membros.homologar", validated_data["pastoral"].pk))
        validated_data["status_aprovacao"] = StatusAprovacao.APROVADO if homologa else StatusAprovacao.PENDENTE
        validated_data["ativo"] = True
        if pessoa is None:
            membro = Membro.objects.create(**validated_data)
        else:
            # A herança multi-tabela salva o pai: copiar todos os campos evita
            # sobrescrever consentimento, datas e demais valores com defaults.
            campos = {f.attname: getattr(pessoa, f.attname) for f in Pessoa._meta.concrete_fields}
            campos.update(validated_data)
            membro = Membro(pessoa_ptr_id=pessoa.pk, **campos)
            membro.save()
        from .lgpd import agendar_link
        agendar_link(membro)
        return membro

    def update(self, instance, validated_data):
        if Usuario.objects.filter(pessoa_id__in=[instance.pk, instance.responsavel_id], is_superuser=True).exists():
            raise serializers.ValidationError("A Pessoa vinculada à raiz só pode ser alterada pelo terminal.")
        dados_responsavel = validated_data.pop("responsavel", serializers.empty)
        if dados_responsavel is not serializers.empty:
            validated_data["responsavel"] = self._persistir_responsavel(instance, dados_responsavel)
        mudou_pastoral = "pastoral" in validated_data and validated_data["pastoral"].pk != instance.pastoral_id
        for campo, valor in validated_data.items():
            setattr(instance, campo, valor)
        instance.save()
        if mudou_pastoral:
            # As funções são de cada pastoral: as habilidades da antiga deixam de valer.
            instance.habilidades.clear()
        return instance


class HabilidadesSerializer(serializers.Serializer):
    habilidades = serializers.PrimaryKeyRelatedField(many=True, queryset=FuncaoPastoral.objects.filter(ativa=True))

    def validate_habilidades(self, funcoes):
        membro = self.context["membro"]
        if any(f.pastoral_id != membro.pastoral_id for f in funcoes):
            raise serializers.ValidationError("As funções devem ser da pastoral do membro.")
        return funcoes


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

    def get_idade(self, membro) -> int | None:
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


def validar_senha(password, usuario):
    """Aplica os validadores de senha do Django (AUTH_PASSWORD_VALIDATORS)."""
    try:
        validate_password(password, usuario)
    except Exception as exc:  # django.core.exceptions.ValidationError
        raise serializers.ValidationError({"password": list(getattr(exc, "messages", [str(exc)]))}) from None
