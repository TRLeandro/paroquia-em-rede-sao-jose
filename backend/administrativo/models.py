"""Modelos do módulo administrativo.

Fonte de verdade: docs/diagramas/administrativo.plantuml.
"""

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.contrib.postgres.fields import ArrayField
from django.db import models
from django.db.models import Q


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
    data_nascimento = models.DateField("data de nascimento")
    ativo = models.BooleanField("ativo", default=True)
    # Data em que a pessoa (ou o responsável, no caso de menor) aceitou o termo da LGPD.
    # Vazio = ainda não consentiu.
    data_consentimento_lgpd = models.DateTimeField("data do consentimento LGPD", null=True, blank=True)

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


class Perfil(models.TextChoices):
    ADMINISTRADOR = "ADMINISTRADOR", "Administrador"
    PAROCO = "PAROCO", "Pároco"
    COORDENADOR = "COORDENADOR", "Coordenador"


class UsuarioManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, pessoa, perfis, password=None, **campos):
        if not email:
            raise ValueError("O e-mail é obrigatório.")
        usuario = self.model(email=self.normalize_email(email).lower(), pessoa=pessoa, perfis=list(perfis), **campos)
        if password:
            usuario.set_password(password)
        else:
            usuario.set_unusable_password()
        usuario.save(using=self._db)
        return usuario

    def create_superuser(self, email, pessoa, password=None, **campos):
        campos["is_superuser"] = True
        return self.create_user(email, pessoa, [Perfil.ADMINISTRADOR], password, **campos)


class Usuario(DefaultEntity, AbstractBaseUser, PermissionsMixin):
    """Login de uma Pessoa (Pessoa 1 -- 0..1 Usuario).

    Só existe enquanto a pessoa tem algum perfil: ao ficar sem perfil o registro é apagado.
    """

    pessoa = models.OneToOneField(Pessoa, verbose_name="pessoa", on_delete=models.CASCADE, related_name="usuario")
    email = models.EmailField("e-mail", unique=True)
    perfis = ArrayField(models.CharField(max_length=20, choices=Perfil.choices), verbose_name="perfis")
    pastoral = models.ForeignKey(
        Pastoral, verbose_name="pastoral que coordena", on_delete=models.PROTECT, null=True, blank=True,
        related_name="coordenadores",
    )

    objects = UsuarioManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["pessoa"]

    class Meta:
        verbose_name = "usuário"
        verbose_name_plural = "usuários"
        ordering = ["email"]
        constraints = [
            models.CheckConstraint(
                name="usuario_perfis_validos",
                condition=Q(perfis__contained_by=[p.value for p in Perfil]),
            ),
            models.CheckConstraint(name="usuario_tem_ao_menos_um_perfil", condition=Q(perfis__len__gt=0)),
            models.CheckConstraint(
                name="usuario_pastoral_somente_coordenador",
                condition=(
                    Q(perfis__contains=[Perfil.COORDENADOR.value], pastoral__isnull=False)
                    | (~Q(perfis__contains=[Perfil.COORDENADOR.value]) & Q(pastoral__isnull=True))
                ),
            ),
        ]

    def __str__(self):
        return self.email

    # O login fica ativo enquanto a pessoa estiver ativa (Pessoa.ativo).
    @property
    def is_active(self):
        return self.pessoa.ativo

    # Acesso ao Django Admin: só o perfil Administrador.
    @property
    def is_staff(self):
        return Perfil.ADMINISTRADOR in self.perfis

    @property
    def nome_completo(self):
        return self.pessoa.nome_completo

    def tem_perfil(self, *perfis):
        return any(p in self.perfis for p in perfis)


class StatusCalendario(models.TextChoices):
    RASCUNHO = "RASCUNHO", "Rascunho"
    PENDENTE_APROVACAO = "PENDENTE_APROVACAO", "Pendente aprovação"
    PUBLICADO = "PUBLICADO", "Publicado"
    CANCELADO = "CANCELADO", "Cancelado"


class CalendarioLiturgico(DefaultEntity):
    ano = models.PositiveSmallIntegerField("ano")
    mes = models.PositiveSmallIntegerField("mês")
    descricao = models.TextField("descrição", blank=True, default="")
    status = models.CharField(
        "status",
        max_length=20,
        choices=StatusCalendario.choices,
        default=StatusCalendario.RASCUNHO,
    )
    criado_por = models.ForeignKey(
        Usuario,
        verbose_name="criado por",
        on_delete=models.SET_NULL,
        related_name="calendarios_criados",
        null=True,
        blank=True,
    )
    aprovado_por = models.ForeignKey(
        Usuario,
        verbose_name="aprovado por",
        on_delete=models.SET_NULL,
        related_name="calendarios_aprovados",
        null=True,
        blank=True,
    )
    aprovado_em = models.DateTimeField("aprovado em", null=True, blank=True)

    class Meta:
        verbose_name = "calendário litúrgico"
        verbose_name_plural = "calendários litúrgicos"
        ordering = ["ano", "mes"]
        constraints = [
            models.UniqueConstraint(fields=["ano", "mes"], name="uniq_calendario_ano_mes"),
            models.CheckConstraint(
                condition=Q(mes__gte=1) & Q(mes__lte=12),
                name="calendario_mes_valido",
            ),
        ]

    def __str__(self):
        return f"{self.mes:02d}/{self.ano}"


class Missa(models.Model):
    calendario = models.ForeignKey(CalendarioLiturgico, on_delete=models.CASCADE, related_name="missas")
    data_hora = models.DateTimeField("data e hora")
    titulo = models.CharField("título", max_length=150, default="Missa")
    vagas_coroinhas = models.PositiveIntegerField("vagas coroinhas", default=0)
    vagas_acolitos = models.PositiveIntegerField("vagas acólitos", default=0)
    esporadica = models.BooleanField("esporádica", default=False)
    is_solene = models.BooleanField("é solene", default=False)

    class Meta:
        verbose_name = "missa"
        verbose_name_plural = "missas"
        ordering = ["data_hora"]
