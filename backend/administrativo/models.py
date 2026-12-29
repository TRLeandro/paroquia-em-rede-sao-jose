"""Modelos do módulo administrativo.

Fonte de verdade: docs/diagramas/administrativo.plantuml.
"""

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models, transaction
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone


class ConflitoDeVersao(Exception):
    """O registro foi alterado por outra pessoa depois de ter sido lido."""


class DefaultEntity(models.Model):
    """Base herdada pelas entidades (DefaultEntity do diagrama).

    ``version`` faz o bloqueio de edição simultânea (bloqueio otimista): cada gravação
    só acontece se a versão no banco ainda for a mesma que foi lida; se outra pessoa
    gravou antes, levanta ``ConflitoDeVersao`` em vez de sobrescrever.
    """

    data_cadastro = models.DateTimeField("data de cadastro", auto_now_add=True)
    data_atualizacao = models.DateTimeField("data de atualização", auto_now=True)
    version = models.BigIntegerField("versão", default=0, editable=False)

    class Meta:
        abstract = True

    def _do_update(self, base_qs, using, pk_val, values, update_fields, forced_update):
        campo_versao = self._meta.get_field("version")
        # Em herança, só a tabela que guarda a coluna "version" participa do bloqueio.
        if base_qs.model is not campo_versao.model:
            return super()._do_update(base_qs, using, pk_val, values, update_fields, forced_update)

        versao_lida = self.version
        nova_versao = versao_lida + 1
        values = [v for v in values if v[0].attname != "version"] + [(campo_versao, None, nova_versao)]
        atualizou = base_qs.filter(pk=pk_val, version=versao_lida)._update(values) > 0
        if atualizou:
            self.version = nova_versao
            return True
        if base_qs.filter(pk=pk_val).exists():
            raise ConflitoDeVersao(f"{self._meta.verbose_name} foi alterado por outra pessoa. Recarregue e tente de novo.")
        return False


class Pessoa(DefaultEntity):
    nome_completo = models.CharField("nome completo", max_length=150)
    telefone = models.CharField("telefone", max_length=20, blank=True)
    data_nascimento = models.DateField("data de nascimento", null=True, blank=True)
    ativo = models.BooleanField("ativo", default=True)
    # Data em que a pessoa (ou o responsável, no caso de menor) aceitou o termo da LGPD.
    # Vazio = ainda não consentiu.
    data_consentimento_lgpd = models.DateTimeField("data do consentimento LGPD", null=True, blank=True)
    # Desligamento: quando preenchido, os dados pessoais são anonimizados nessa data (prazo do termo LGPD).
    anonimizar_em = models.DateTimeField("anonimizar em", null=True, blank=True)
    anonimizado = models.BooleanField("anonimizado", default=False)

    class Meta:
        verbose_name = "pessoa"
        verbose_name_plural = "pessoas"
        ordering = ["nome_completo"]

    def __init__(self, *args, **kwargs):
        nome = kwargs.pop("nome", None)
        if nome is not None:
            kwargs["nome_completo"] = nome
        super().__init__(*args, **kwargs)

    @property
    def nome(self):
        return self.nome_completo

    @nome.setter
    def nome(self, valor):
        self.nome_completo = valor

    def __str__(self):
        return self.nome_completo


class Responsavel(Pessoa):
    """Responsável legal de um membro menor de idade."""

    # Ligação explícita com Pessoa: sem o related_name, o Django criaria o atalho
    # pessoa.responsavel, que colide com o campo Membro.responsavel.
    pessoa_ptr = models.OneToOneField(
        Pessoa, on_delete=models.CASCADE, parent_link=True, primary_key=True, related_name="como_responsavel",
    )

    class Meta:
        verbose_name = "responsável"
        verbose_name_plural = "responsáveis"
        ordering = ["nome_completo"]


class StatusAprovacao(models.TextChoices):
    PENDENTE = "PENDENTE", "Pendente"
    APROVADO = "APROVADO", "Aprovado"
    RECUSADO = "RECUSADO", "Recusado"


class Membro(Pessoa):
    """Voluntário de uma pastoral.

    ``status_aprovacao`` só registra a homologação do cadastro; estar ativo ou
    desativado é o ``Pessoa.ativo``.
    """

    status_aprovacao = models.CharField(
        "status de aprovação",
        max_length=10,
        choices=StatusAprovacao.choices,
        default=StatusAprovacao.PENDENTE,
    )
    pastoral = models.ForeignKey(
        "Pastoral",
        verbose_name="pastoral",
        on_delete=models.PROTECT,
        related_name="membros",
    )
    responsavel = models.ForeignKey(
        Responsavel,
        verbose_name="responsável",
        on_delete=models.PROTECT,
        related_name="membros",
        null=True,
        blank=True,
    )
    # Funções que o membro sabe exercer: a geração da escala sorteia entre elas.
    habilidades = models.ManyToManyField(
        "FuncaoPastoral",
        verbose_name="habilidades",
        related_name="habilitados",
        blank=True,
    )

    class Meta:
        verbose_name = "membro"
        verbose_name_plural = "membros"
        ordering = ["nome_completo"]


class Pastoral(DefaultEntity):
    nome = models.CharField("nome", max_length=100, unique=True)

    class Meta:
        verbose_name = "pastoral"
        verbose_name_plural = "pastorais"
        ordering = ["nome"]

    def __str__(self):
        return self.nome


class UsuarioManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, pessoa, password=None, **campos):
        if not email:
            raise ValueError("O e-mail é obrigatório.")
        usuario = self.model(email=self.normalize_email(email).lower(), pessoa=pessoa, **campos)
        if password:
            usuario.set_password(password)
        else:
            usuario.set_unusable_password()
        usuario.save(using=self._db)
        return usuario

    def create_superuser(self, email, pessoa, password=None, **campos):
        campos["is_superuser"] = True
        return self.create_user(email, pessoa, password, **campos)


class Usuario(DefaultEntity, AbstractBaseUser, PermissionsMixin):
    """Conta opcional de Pessoa; raiz única mantida exclusivamente pelo terminal."""

    pessoa = models.OneToOneField(Pessoa, on_delete=models.CASCADE, related_name="usuario")
    email = models.EmailField("e-mail", unique=True)
    conta_ativa = models.BooleanField(default=True)
    ultimo_modelo = models.ForeignKey(
        "GrupoModelo", null=True, blank=True, on_delete=models.SET_NULL, related_name="ultimas_aplicacoes"
    )
    ultimo_modelo_nome = models.CharField(max_length=100, blank=True)
    ultimo_modelo_aplicado_em = models.DateTimeField(null=True, blank=True)

    objects = UsuarioManager()
    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["pessoa"]

    class Meta:
        ordering = ["email"]
        constraints = [
            models.UniqueConstraint(fields=["is_superuser"], condition=Q(is_superuser=True), name="usuario_raiz_unica"),
        ]

    def save(self, *args, **kwargs):
        with transaction.atomic():
            anterior = type(self).objects.select_for_update().filter(pk=self.pk).first() if self.pk else None
            super().save(*args, **kwargs)
            if anterior and any(getattr(anterior, c) != getattr(self, c) for c in ("password", "email", "conta_ativa")):
                from .services.acessos import encerrar_sessoes
                encerrar_sessoes(self)

    @property
    def raiz(self):
        return self.is_superuser

    @property
    def is_active(self):
        return self.conta_ativa and not self.pessoa.anonimizado

    @property
    def is_staff(self):
        return self.raiz

    @property
    def nome_completo(self):
        return self.pessoa.nome_completo

    def pode(self, codigo, pastoral_id=None):
        from .services.acessos import pode
        return pode(self, codigo, pastoral_id)

    def __str__(self):
        return self.email


class Permissao(DefaultEntity):
    codigo = models.CharField(max_length=70, unique=True)
    nome = models.CharField(max_length=150)
    alcance = models.CharField(max_length=20)

    class Meta:
        ordering = ["codigo"]


class GrupoModelo(DefaultEntity):
    nome = models.CharField(max_length=100, unique=True)

    class Meta:
        ordering = ["nome"]


class ConfiguracaoCoordenacao(DefaultEntity):
    pastoral = models.OneToOneField(Pastoral, null=True, blank=True, on_delete=models.CASCADE, related_name="configuracao_coordenacao")
    geral = models.BooleanField(default=False)
    modelos = models.ManyToManyField(GrupoModelo, blank=True)


    class Meta:
        constraints = [models.UniqueConstraint(fields=["geral"], condition=models.Q(geral=True), name="configuracao_usuarios_geral_unica")]


class NomeacaoCoordenacao(DefaultEntity):
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name="coordenacoes")
    pastoral = models.ForeignKey(Pastoral, null=True, blank=True, on_delete=models.PROTECT)
    modelo = models.ForeignKey(GrupoModelo, null=True, on_delete=models.SET_NULL)
    modelo_nome = models.CharField(max_length=100)
    permissoes = models.JSONField(default=list)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["usuario", "pastoral"], name="coordenacao_usuario_pastoral_unica"),
                       models.UniqueConstraint(fields=["usuario"], condition=models.Q(pastoral__isnull=True),
                                               name="concessao_usuario_geral_unica")]


class ConfiguracaoAcesso(DefaultEntity):
    permissao = models.ForeignKey(Permissao, on_delete=models.PROTECT)
    permitido = models.BooleanField(default=False)
    todas_pastorais = models.BooleanField(default=False)
    pastorais = models.ManyToManyField(Pastoral, blank=True)

    class Meta:
        abstract = True


class PermissaoUsuario(ConfiguracaoAcesso):
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name="concessoes")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["usuario", "permissao"], name="usuario_permissao_unica")]


class PermissaoGrupo(ConfiguracaoAcesso):
    grupo = models.ForeignKey(GrupoModelo, on_delete=models.CASCADE, related_name="concessoes")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["grupo", "permissao"], name="grupo_permissao_unica")]


class StatusCalendario(models.TextChoices):
    EM_ELABORACAO = "EM_ELABORACAO", "Em elaboração"
    HOMOLOGADO = "HOMOLOGADO", "Homologado"


class StatusEscala(models.TextChoices):
    RASCUNHO = "RASCUNHO", "Rascunho"
    EM_COLETA = "EM_COLETA", "Em coleta"
    EM_MONTAGEM = "EM_MONTAGEM", "Em montagem"
    AGUARDANDO_APROVACAO = "AGUARDANDO_APROVACAO", "Aguardando aprovação"
    PUBLICADA = "PUBLICADA", "Publicada"


class TipoMissa(models.TextChoices):
    DOMINICAL = "DOMINICAL", "Dominical"
    COMUM = "COMUM", "Comum"
    SOLENE = "SOLENE", "Solene"
    # Missas fora das categorias acima (ex.: exequial, votiva), criadas como última hora.
    OUTRA = "OUTRA", "Outras missas"


class CorLiturgica(models.TextChoices):
    VERDE = "VERDE", "Verde"
    BRANCO = "BRANCO", "Branco"
    VERMELHO = "VERMELHO", "Vermelho"
    ROXO = "ROXO", "Roxo"
    ROSA = "ROSA", "Rosa"


class GrauLiturgico(models.TextChoices):
    SOLENIDADE = "S", "Solenidade"
    FESTA = "F", "Festa"
    MEMORIA = "M", "Memória"
    MEMORIA_FACULTATIVA = "m", "Memória facultativa"
    DIA_COMUM = "", "Dia comum"


class CelebracaoLiturgica(DefaultEntity):
    """Celebração de um dia do calendário litúrgico importado pelo Administrador (.ics).

    Um dia pode ter várias (ex.: feria e memórias facultativas); ``padrao`` marca a que
    preenche as missas geradas. Pároco e Administrador trocam a celebração missa a missa.
    """

    data = models.DateField("data", db_index=True)
    nome = models.CharField("nome", max_length=200)
    cor_liturgica = models.CharField(max_length=8, choices=CorLiturgica.choices)
    grau = models.CharField(max_length=1, choices=GrauLiturgico.choices, blank=True, default="")
    tipo_missa = models.CharField(max_length=10, choices=TipoMissa.choices, default=TipoMissa.COMUM)
    padrao = models.BooleanField("padrão do dia", default=False)

    class Meta:
        verbose_name = "celebração litúrgica"
        verbose_name_plural = "celebrações litúrgicas"
        ordering = ["data", "-padrao", "pk"]
        constraints = [models.UniqueConstraint(fields=["data", "nome"], name="uniq_celebracao_data_nome")]

    def __str__(self):
        return f"{self.data:%d/%m/%Y} {self.nome}"


class EscalaMes(DefaultEntity):
    ano = models.PositiveSmallIntegerField()
    mes = models.PositiveSmallIntegerField()
    status_calendario = models.CharField(max_length=20, choices=StatusCalendario.choices, default=StatusCalendario.EM_ELABORACAO)
    status_escala = models.CharField(max_length=20, choices=StatusEscala.choices, default=StatusEscala.RASCUNHO)
    inicio_coleta = models.DateTimeField(null=True, blank=True)
    fim_coleta = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["ano", "mes"]
        constraints = [
            models.UniqueConstraint(fields=["ano", "mes"], name="uniq_calendario_ano_mes"),
            models.CheckConstraint(condition=Q(mes__gte=1, mes__lte=12), name="calendario_mes_valido"),
        ]


class CelebracaoBase(DefaultEntity):
    nome = models.CharField(max_length=150, default="Missa")
    cor_liturgica = models.CharField(max_length=8, choices=CorLiturgica.choices, default=CorLiturgica.VERDE)
    tipo_missa = models.CharField(max_length=10, choices=TipoMissa.choices, default=TipoMissa.COMUM)
    comunidade = models.ForeignKey(
        "Comunidade",
        verbose_name="comunidade",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="%(class)ss",
    )

    class Meta:
        abstract = True


class Missa(CelebracaoBase):
    nome = models.CharField(max_length=200, default="Missa")
    escala_mes = models.ForeignKey(EscalaMes, on_delete=models.CASCADE, related_name="missas")
    data = models.DateTimeField()
    # Celebração do calendário litúrgico escolhida para esta missa (opcional).
    celebracao = models.ForeignKey(CelebracaoLiturgica, on_delete=models.SET_NULL, null=True, blank=True,
                                   related_name="missas", verbose_name="celebração")

    class Meta:
        ordering = ["data", "comunidade__sigla", "pk"]


class HorarioSemanal(CelebracaoBase):
    dia_semana = models.PositiveSmallIntegerField()
    hora = models.TimeField()

    class Meta:
        ordering = ["dia_semana", "hora", "comunidade__sigla", "pk"]
        constraints = [models.CheckConstraint(condition=Q(dia_semana__lte=6), name="dia_semana_valido")]


class ConfiguracaoTipoMissa(DefaultEntity):
    pastoral = models.ForeignKey(Pastoral, on_delete=models.CASCADE, related_name="configuracoes")
    tipo_missa = models.CharField(max_length=10, choices=TipoMissa.choices)
    quantidade_membros_sugerida = models.PositiveIntegerField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["pastoral", "tipo_missa"], name="uniq_config_pastoral_tipo")]


class VagasPastoral(DefaultEntity):
    missa = models.ForeignKey(Missa, on_delete=models.CASCADE, related_name="vagas", null=True, blank=True)
    horario = models.ForeignKey(HorarioSemanal, on_delete=models.CASCADE, related_name="vagas", null=True, blank=True)
    pastoral = models.ForeignKey(Pastoral, on_delete=models.PROTECT, related_name="vagas")
    vagas = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.CheckConstraint(condition=(Q(missa__isnull=False, horario__isnull=True)
                                              | Q(missa__isnull=True, horario__isnull=False)), name="vagas_um_destino"),
            models.UniqueConstraint(fields=["missa", "pastoral"], name="uniq_vagas_missa_pastoral"),
            models.UniqueConstraint(fields=["horario", "pastoral"], name="uniq_vagas_horario_pastoral"),
        ]


class Disponibilidade(DefaultEntity):
    membro = models.ForeignKey(Membro, on_delete=models.CASCADE, related_name="disponibilidades")
    missa = models.ForeignKey(Missa, on_delete=models.CASCADE, related_name="disponibilidades")
    data_resposta = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["membro", "missa"], name="uniq_disponibilidade_membro_missa")]


def todos_tipos_missa():
    return ["COMUM", "DOMINICAL", "SOLENE", "OUTRA"]


class FuncaoPastoral(DefaultEntity):
    """Função que um servidor exerce na missa (ex.: Turíbulo, Naveta), cadastrada por pastoral.

    Excluir uma função já usada em escalas só a arquiva (``ativa=False``): ela some das listas,
    mas as escalas antigas continuam mostrando quem serviu em qual função.
    """

    pastoral = models.ForeignKey(Pastoral, on_delete=models.CASCADE, related_name="funcoes")
    nome = models.CharField("nome", max_length=60)
    ativa = models.BooleanField("ativa", default=True)
    # Categorias de missa em que a função existe (ex.: Naveta só em solenidades).
    tipos_missa = models.JSONField("categorias de missa", default=todos_tipos_missa)

    def vale_para(self, tipo_missa):
        return tipo_missa in (self.tipos_missa or [])

    class Meta:
        verbose_name = "função da pastoral"
        verbose_name_plural = "funções das pastorais"
        ordering = ["pastoral__nome", "nome"]
        constraints = [models.UniqueConstraint(fields=["pastoral", "nome"], name="uniq_funcao_pastoral_nome")]

    def __str__(self):
        return f"{self.nome} ({self.pastoral})"


class ModeloMensagem(DefaultEntity):
    """Texto de uma mensagem de WhatsApp alterado pelo Administrador (padrões em services/mensagens.py)."""

    chave = models.CharField("chave", max_length=40, unique=True)
    texto = models.TextField("texto")

    class Meta:
        verbose_name = "modelo de mensagem"
        verbose_name_plural = "modelos de mensagem"

    def __str__(self):
        return self.chave


class Escalacao(DefaultEntity):
    membro = models.ForeignKey(Membro, on_delete=models.CASCADE, related_name="escalacoes")
    missa = models.ForeignKey(Missa, on_delete=models.CASCADE, related_name="escalacoes")
    data_escalacao = models.DateTimeField(auto_now_add=True)
    # Lembrete da véspera: preenchido quando o WhatsApp foi entregue ao gateway; garante um único aviso.
    lembrete_enviado_em = models.DateTimeField("lembrete enviado em", null=True, blank=True)
    # Convocação de missa de última hora: vale na hora, mesmo com a escala do mês ainda não publicada.
    convocacao_direta = models.BooleanField("convocação direta", default=False)
    # Função do servidor nesta missa; excluir a função só limpa o campo.
    funcao = models.ForeignKey("FuncaoPastoral", on_delete=models.SET_NULL, null=True, blank=True,
                               related_name="escalacoes", verbose_name="função")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["membro", "missa"], name="uniq_escalacao_membro_missa")]


class SessaoUsuario(DefaultEntity):
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name="sessoes")
    expira_em = models.DateTimeField()
    revogada_em = models.DateTimeField(null=True, blank=True)
    vinculo = models.CharField(max_length=64)
    refresh_jti = models.CharField(max_length=64)
    refresh_anterior_jti = models.CharField(max_length=64, blank=True)
    renovada_em = models.DateTimeField(null=True, blank=True)
    atividade_em = models.DateTimeField(default=timezone.now)
    confirmada_em = models.DateTimeField(null=True, blank=True)
    senha_confirmada_em = models.DateTimeField(null=True, blank=True)
    navegador = models.CharField(max_length=80, blank=True)


class LimiteAutenticacao(DefaultEntity):
    chave = models.CharField(max_length=64, unique=True)
    falhas = models.PositiveIntegerField(default=0)
    inicio_em = models.DateTimeField(default=timezone.now)
    bloqueado_ate = models.DateTimeField(null=True, blank=True)


class NavegadorConfiavel(DefaultEntity):
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name="navegadores")
    segredo_hash = models.CharField(max_length=64, unique=True)
    vinculo = models.CharField(max_length=64)
    expira_em = models.DateTimeField()
    revogado_em = models.DateTimeField(null=True, blank=True)


class ModeloPdf(models.TextChoices):
    PADRAO = "padrao", "Padrão (lista por missa)"
    GRADE_PASTORAIS = "grade_pastorais", "Grade por pastorais (paisagem)"


class ConfiguracaoInstituicao(DefaultEntity):
    """Identidade institucional e preferências globais da paróquia (registro único)."""

    singleton = models.BooleanField(default=True, editable=False)
    sistema_nome = models.CharField("nome do sistema", max_length=100, blank=True, default="")
    nome_curto = models.CharField("nome curto da paróquia", max_length=100, blank=True, default="")
    nome_completo = models.CharField("nome completo da paróquia", max_length=200, blank=True, default="")
    secretaria_label = models.CharField("rótulo da secretaria", max_length=120, blank=True, default="")
    secretaria_contato = models.CharField("contato da secretaria", max_length=120, blank=True, default="")
    lgpd_armazenamento_texto = models.TextField("texto de armazenamento LGPD", blank=True, default="")
    cor_primaria = models.CharField("cor primária", max_length=7, blank=True, default="")
    pdf_modelo = models.CharField("modelo do PDF", max_length=20, choices=ModeloPdf.choices, blank=True, default="")
    logo_bytes = models.BinaryField("arquivo da logo", null=True, blank=True)
    logo_content_type = models.CharField("tipo da logo", max_length=32, blank=True, default="")
    logo_etag = models.CharField("ETag da logo", max_length=64, blank=True, default="")

    class Meta:
        verbose_name = "configuração da instituição"
        verbose_name_plural = "configurações da instituição"
        constraints = [
            models.UniqueConstraint(
                fields=["singleton"],
                condition=Q(singleton=True),
                name="uniq_config_instituicao_singleton",
            ),
        ]

    def __str__(self):
        return self.nome_curto or "Configuração da instituição"


class Comunidade(DefaultEntity):
    """Comunidade ou capela onde as celebrações acontecem (opcional)."""

    nome = models.CharField("nome", max_length=120, unique=True)
    sigla = models.CharField("sigla", max_length=16, unique=True)
    ativa = models.BooleanField("ativa", default=True)

    class Meta:
        verbose_name = "comunidade"
        verbose_name_plural = "comunidades"
        ordering = ["nome"]
        constraints = [
            models.UniqueConstraint(Lower("nome"), name="uniq_comunidade_nome_ci"),
            models.UniqueConstraint(Lower("sigla"), name="uniq_comunidade_sigla_ci"),
        ]

    def __str__(self):
        return f"{self.nome} ({self.sigla})"
