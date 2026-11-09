"""Fábricas de dados de teste.

Os NOMES DE CAMPOS abaixo vêm dos checklists das issues (S1-BE-02, S1-BE-03,
S2-BE-01, S2-BE-02, S3-BE-01, S3-BE-02, S3-BE-03). É o único lugar da suíte que
conhece o formato dos modelos: se a implementação usar outro nome de campo,
ajuste só aqui.
"""

from datetime import date, datetime, time, timedelta

from django.utils import timezone

from .interfaces import carregar

# ------------------------------------------------------------------ valores das issues
ADMIN, PADRE, COORDENADOR = "ADMINISTRADOR", "PAROCO", "COORDENADOR"  # S1-BE-02 (enum Perfil do diagrama)
PENDENTE, APROVADO, RECUSADO = "PENDENTE", "APROVADO", "RECUSADO"  # enum StatusAprovacao do diagrama
CAL_RASCUNHO, CAL_PUBLICADO = "EM_ELABORACAO", "HOMOLOGADO"  # S2-BE-01
ESC_RASCUNHO, ESC_PENDENTE, ESC_PUBLICADA = "EM_MONTAGEM", "AGUARDANDO_APROVACAO", "PUBLICADA"  # S3-BE-03
AUTOMATICA, MANUAL, FORCADO = "AUTOMATICA", "MANUAL", "FORCADO"  # S3-BE-02
MAGIC_LINK = "MAGIC_LINK"  # S3-BE-01

SENHA = "Senha-Forte-2026"


def M(nome):
    """Modelo/peça da aplicação pelo nome (ver interfaces.CAMINHOS)."""
    return carregar(nome)


def quando(ano, mes, dia, hora=19, minuto=0):
    """datetime com fuso do projeto (settings.TIME_ZONE)."""
    return timezone.make_aware(datetime(ano, mes, dia, hora, minuto))


# ------------------------------------------------------------------ pessoas
def pastoral(nome):
    return M("Pastoral").objects.create(nome=nome)


def pessoa(nome="Pessoa Teste", nascimento=date(1980, 1, 1), telefone="+5563999990000", ativo=True):
    return M("Pessoa").objects.create(nome_completo=nome, data_nascimento=nascimento, telefone=telefone, ativo=ativo)


def usuario(email, perfil, pastoral=None, nome=None):
    """Pessoa + Usuario (login). ``perfil`` pode ser um perfil ou uma lista de perfis."""
    from administrativo.catalogo_acessos import CATALOGO
    from administrativo.models import Permissao, PermissaoUsuario

    perfis = list(perfil) if isinstance(perfil, (list, tuple)) else [perfil]
    conta = M("Usuario").objects.create_user(email=email, pessoa=pessoa(nome or email.split("@")[0].title()), password=SENHA)
    for codigo, info in CATALOGO.items():
        if COORDENADOR in perfis and PADRE not in perfis and ADMIN not in perfis:
            permitidas = {
                "membros.consultar",
                "membros.cadastrar",
                "membros.editar",
                "membros.enviar_aviso",
                "lgpd.reenviar",
                "pastorais.consultar",
                "funcoes.consultar",
                "painel.consultar",
                "calendario.consultar",
                "disponibilidades.consultar",
                "escalas.consultar",
                "escalas.gerar_previa",
                "escalas.aplicar_algoritmo",
                "escalas.adicionar",
                "escalas.remover",
                "escalas.definir_funcao",
                "escalas.exportar_pdf",
                "escalas.enviar_aprovacao",
            }
            if codigo not in permitidas:
                continue
        elif PADRE in perfis and ADMIN not in perfis:
            if codigo in {
                "liturgia.importar",
                "liturgia.consultar_anos",
                "lgpd.revogar",
                "whatsapp.reconectar",
                "funcoes.cadastrar",
                "funcoes.editar",
                "funcoes.excluir",
                "pastorais.cadastrar",
                "pastorais.editar",
                "pastorais.excluir",
            } or codigo.startswith("mensagens."):
                continue
        permissao, _ = Permissao.objects.get_or_create(codigo=codigo, defaults=info)
        restrito = COORDENADOR in perfis and PADRE not in perfis and ADMIN not in perfis and info["alcance"] == "POR_PASTORAL"
        grant = PermissaoUsuario.objects.create(
            usuario=conta, permissao=permissao, permitido=True, todas_pastorais=info["alcance"] == "POR_PASTORAL" and not restrito
        )
        if restrito and pastoral:
            grant.pastorais.add(pastoral)
    return conta


def responsavel(nome="Ana Souza", telefone="+5563999990002", nascimento=date(1985, 1, 1)):
    return M("Responsavel").objects.create(
        nome_completo=nome,
        telefone=telefone,
        data_nascimento=nascimento,
        data_consentimento_lgpd=timezone.now(),
    )


def membro(nome, pastoral, status=APROVADO, ativo=True, telefone="+5563999990001", nascimento=date(2000, 1, 1), resp=None, **extra):
    return M("Membro").objects.create(
        nome_completo=nome,
        data_nascimento=nascimento,
        telefone=telefone,
        pastoral=pastoral,
        status_aprovacao=status,
        ativo=ativo,
        data_consentimento_lgpd=timezone.now(),
        responsavel=resp,
        **extra,
    )


def menor(nome, pastoral, status=APROVADO, ativo=True, telefone="+5563999990011", resp=None):
    hoje = date.today()
    nasc = date(hoje.year - 12, 1, 1)
    return membro(nome, pastoral, status=status, ativo=ativo, telefone=telefone, nascimento=nasc, resp=resp or responsavel())


# ------------------------------------------------------------------ calendário e missas
def calendario(ano=2026, mes=11, status=CAL_RASCUNHO, descricao=""):
    return M("EscalaMes").objects.create(ano=ano, mes=mes, status_calendario=status)


def config_grade(dia_semana, horario, titulo="Missa", vagas_coroinhas=4, vagas_acolitos=2, is_solene=False):
    from administrativo.models import HorarioSemanal, VagasPastoral

    regra = HorarioSemanal.objects.create(dia_semana=dia_semana, hora=horario, nome=titulo, tipo_missa="SOLENE" if is_solene else "COMUM")
    for nome, vagas in (("Coroinhas", vagas_coroinhas), ("Acólitos", vagas_acolitos)):
        pastoral_, _ = M("Pastoral").objects.get_or_create(nome=nome)
        VagasPastoral.objects.create(horario=regra, pastoral=pastoral_, vagas=vagas)
    return regra


def missa(cal, data_hora, titulo="Missa", vagas_coroinhas=2, vagas_acolitos=2, esporadica=False, is_solene=False):
    from administrativo.models import VagasPastoral

    obj = M("Missa").objects.create(escala_mes=cal, data=data_hora, nome=titulo, tipo_missa="SOLENE" if is_solene else "COMUM")
    for nome, vagas in (("Coroinhas", vagas_coroinhas), ("Acólitos", vagas_acolitos)):
        pastoral_, _ = M("Pastoral").objects.get_or_create(nome=nome)
        VagasPastoral.objects.create(missa=obj, pastoral=pastoral_, vagas=vagas)
    return obj


def escala(cal, pastoral=None, status=ESC_RASCUNHO):
    cal.status_escala = status
    cal.save()
    return cal


def disponibilidade(membro_, missa_, data_resposta=None):
    return M("Disponibilidade").objects.create(
        membro=membro_,
        missa=missa_,
        data_resposta=data_resposta or timezone.now(),
    )


def escalacao(missa_, membro_, tipo=AUTOMATICA, data_ciencia=None):
    return M("Escalacao").objects.create(missa=missa_, membro=membro_)


__all__ = [n for n in dir() if not n.startswith("_")] + ["date", "datetime", "time", "timedelta"]


def refresh_sessao(usuario):
    from django.conf import settings
    from django.utils import timezone
    from rest_framework_simplejwt.tokens import RefreshToken

    from administrativo.autenticacao import vinculo
    from administrativo.models import SessaoUsuario
    token = RefreshToken.for_user(usuario)
    sessao = SessaoUsuario.objects.create(usuario=usuario, vinculo=vinculo(usuario), confirmada_em=timezone.now(),
        expira_em=timezone.now() + settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"], refresh_jti=token["jti"])
    token["sid"] = sessao.pk
    return token
