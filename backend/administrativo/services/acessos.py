"""Autorização por ação/alcance e aplicação de modelos sem herança."""

from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from ..catalogo_acessos import CATALOGO, DEPENDENCIAS
from ..models import GrupoModelo, Membro, NomeacaoCoordenacao, Pastoral, Permissao, PermissaoGrupo, PermissaoUsuario


def configuracao(titular):
    return [
        {
            "codigo": c.permissao.codigo,
            "permitido": c.permitido,
            "todas_pastorais": c.todas_pastorais,
            "pastorais": sorted(p.pk for p in c.pastorais.all()),
        }
        for c in titular.concessoes.select_related("permissao").prefetch_related("pastorais").order_by("permissao__codigo")
        if c.permissao.codigo in CATALOGO
    ]


def carregar_acessos_requisicao(usuario):
    """Snapshot apenas do usuário desta requisição; reconstruído em cada autorização HTTP."""
    usuario._acessos_requisicao = {}
    if usuario.raiz:
        return
    for c in configuracao_efetiva(usuario):
        codigo = c["codigo"]
        if codigo in CATALOGO and c["permitido"]:
            usuario._acessos_requisicao[codigo] = (
                None if CATALOGO[codigo]["alcance"] != "POR_PASTORAL" or c["todas_pastorais"] else set(c["pastorais"])
            )


def configuracao_efetiva(usuario):
    """Une concessões diretas a cópias independentes de nomeações, sem herança de modelo.

    Nomeações feitas em Membros somam-se às concessões diretas. Como o editor grava
    Negar para tudo o que não está permitido, um Negar direto não anula a nomeação:
    a tela da conta mostra esses acessos à parte (``acessos_por_nomeacao``).
    """
    resultado = {c["codigo"]: c for c in configuracao(usuario)}
    for nomeacao in usuario.coordenacoes.all():
        for item in nomeacao.permissoes:
            if item["codigo"] not in CATALOGO or not item["permitido"]:
                continue
            codigo = item["codigo"]
            atual = resultado.get(codigo)
            if atual is None or not atual["permitido"]:
                resultado[codigo] = {**item, "pastorais": list(item["pastorais"])}
            else:
                atual["todas_pastorais"] = atual["todas_pastorais"] or item["todas_pastorais"]
                atual["pastorais"] = [] if atual["todas_pastorais"] else sorted(set(atual["pastorais"]) | set(item["pastorais"]))
    return list(resultado.values())


def alcance(usuario, codigo):
    """None = todas/sem pastoral; conjunto vazio = negado."""
    if codigo not in CATALOGO or not usuario or not usuario.is_authenticated or not usuario.is_active:
        return set()
    if usuario.raiz:
        return None
    if hasattr(usuario, "_acessos_requisicao"):
        return usuario._acessos_requisicao.get(codigo, set())
    concessao = usuario.concessoes.filter(permissao__codigo=codigo, permitido=True).first()
    ids = set()
    if concessao is not None:
        if CATALOGO[codigo]["alcance"] != "POR_PASTORAL" or concessao.todas_pastorais:
            return None
        ids.update(concessao.pastorais.values_list("pk", flat=True))
    for nomeacao in usuario.coordenacoes.all():
        for item in nomeacao.permissoes:
            if item["codigo"] == codigo and item["permitido"]:
                if CATALOGO[codigo]["alcance"] != "POR_PASTORAL" or item["todas_pastorais"]:
                    return None
                ids.update(item["pastorais"])
    return ids


def pastorais_para_escolha(usuario):
    """Soma o alcance de todas as permissões sobre pastorais. None = todas; vazio = nenhuma."""
    if not usuario or not usuario.is_authenticated or not usuario.is_active:
        return set()
    if usuario.raiz:
        return None
    ids = set()
    for codigo, info in CATALOGO.items():
        if info["alcance"] == "SEM_PASTORAL":
            continue
        escopo = alcance(usuario, codigo)
        if escopo is None:
            return None
        ids |= escopo
    return ids


def pode(usuario, codigo, pastoral_id=None):
    ids = alcance(usuario, codigo)
    return ids is None or bool(ids) and (pastoral_id is None or pastoral_id in ids)


def exigir(usuario, codigo, pastoral_id=None):
    if not pode(usuario, codigo, pastoral_id):
        raise PermissionDenied("Você não possui permissão para esta ação neste alcance.")


def filtrar(qs, usuario, codigo, campo="pastoral_id", pastoral_id=None):
    exigir(usuario, codigo, pastoral_id)
    ids = alcance(usuario, codigo)
    if pastoral_id is not None:
        return qs.filter(**{campo: pastoral_id})
    return qs if ids is None else qs.filter(**{campo + "__in": ids})


def normalizar(dados):
    if not isinstance(dados, list):
        raise ValidationError({"permissoes": "Informe uma lista de permissões."})
    existentes = set(Pastoral.objects.values_list("pk", flat=True))
    resultado = {}
    for item in dados:
        if not isinstance(item, dict):
            raise ValidationError({"permissoes": "Configuração inválida."})
        codigo = item.get("codigo")
        if not isinstance(codigo, str) or codigo not in CATALOGO or codigo in resultado:
            raise ValidationError({"permissoes": "Permissão desconhecida ou repetida."})
        permitido = item.get("permitido", False)
        todas = item.get("todas_pastorais", False)
        ids = item.get("pastorais", [])
        if type(permitido) is not bool or type(todas) is not bool or not isinstance(ids, list):
            raise ValidationError({"permissoes": "Tipos inválidos na configuração."})
        if any(type(pk) is not int or pk not in existentes for pk in ids):
            raise ValidationError({"permissoes": "Pastoral inexistente ou inválida."})
        por_pastoral = CATALOGO[codigo]["alcance"] == "POR_PASTORAL"
        if por_pastoral and permitido and not todas and not ids:
            raise ValidationError({"permissoes": f"Selecione pastorais para {CATALOGO[codigo]['nome']}."})
        if not por_pastoral and (todas or ids):
            raise ValidationError({"permissoes": "Esta ação não aceita seleção de pastoral."})
        resultado[codigo] = {
            "codigo": codigo,
            "permitido": permitido,
            "todas_pastorais": todas if por_pastoral else False,
            "pastorais": sorted(set(ids)) if por_pastoral and not todas else [],
        }
    # Dependências são selecionadas pelo editor e verificadas aqui, sem concessão silenciosa na API.
    for codigo, item in resultado.items():
        if not item["permitido"]:
            continue
        for dep in DEPENDENCIAS.get(codigo, []):
            consulta = resultado.get(dep)
            if not consulta or not consulta["permitido"]:
                raise ValidationError({"permissoes": f"{codigo} exige {dep}."})
            if CATALOGO[dep]["alcance"] == "POR_PASTORAL":
                global_origem = CATALOGO[codigo]["alcance"] != "POR_PASTORAL" or item["todas_pastorais"]
                if not consulta["todas_pastorais"] and (global_origem or not set(item["pastorais"]) <= set(consulta["pastorais"])):
                    raise ValidationError({"permissoes": f"O alcance de {dep} não cobre {codigo}."})
    return sorted(resultado.values(), key=lambda c: c["codigo"])


def pessoas_ocultas_ids():
    """Pessoas cuja conta tem Ocultar no sistema permitido, direto ou por nomeação.

    Ficam fora das escolhas de Pessoa; a gestão de usuários e grupos continua listando todas.
    """
    ids = set(
        PermissaoUsuario.objects.filter(permissao__codigo="membros.ocultar", permitido=True).values_list("usuario__pessoa_id", flat=True)
    )
    for nomeacao in NomeacaoCoordenacao.objects.select_related("usuario"):
        if any(i.get("codigo") == "membros.ocultar" and i.get("permitido") for i in nomeacao.permissoes):
            ids.add(nomeacao.usuario.pessoa_id)
    return ids


@transaction.atomic
def substituir(titular, dados):
    dados = normalizar(dados)
    if (
        not isinstance(titular, GrupoModelo)
        and any(c["codigo"] == "membros.ocultar" and c["permitido"] for c in dados)
        and Membro.objects.filter(pk=titular.pessoa_id).exists()
    ):
        raise ValidationError({"permissoes": "Quem já é membro não pode ser ocultado no sistema."})
    if hasattr(titular, "_acessos_requisicao"):
        del titular._acessos_requisicao
    titular.concessoes.all().delete()
    modelo = PermissaoGrupo if isinstance(titular, GrupoModelo) else PermissaoUsuario
    chave = "grupo" if isinstance(titular, GrupoModelo) else "usuario"
    permissoes = dict(Permissao.objects.values_list("codigo", "pk"))
    for item in dados:
        registro = modelo.objects.create(
            **{chave: titular},
            permissao_id=permissoes[item["codigo"]],
            permitido=item["permitido"],
            todas_pastorais=item["todas_pastorais"],
        )
        registro.pastorais.set(item["pastorais"])


def catalogo():
    return [{"codigo": codigo, **info, "dependencias": DEPENDENCIAS.get(codigo, [])} for codigo, info in CATALOGO.items()]


def acessos_por_nomeacao(usuario):
    """Concessões vindas de Membros, que valem além das gravadas diretamente na conta."""
    itens = []
    for nomeacao in usuario.coordenacoes.all():
        for item in nomeacao.permissoes:
            if item["codigo"] in CATALOGO and item["permitido"]:
                itens.append(
                    {
                        "nomeacao_id": nomeacao.pk,
                        "modelo_nome": nomeacao.modelo_nome,
                        "codigo": item["codigo"],
                        "todas_pastorais": item["todas_pastorais"],
                        "pastorais": list(item["pastorais"]),
                    }
                )
    return itens


def encerrar_sessoes(usuario):
    """Revoga sessões e navegadores, inclusive depois de eventual reativação."""
    from django.utils import timezone

    from administrativo.models import NavegadorConfiavel, SessaoUsuario

    SessaoUsuario.objects.filter(usuario=usuario, revogada_em__isnull=True).update(revogada_em=timezone.now())
    NavegadorConfiavel.objects.filter(usuario=usuario, revogado_em__isnull=True).update(revogado_em=timezone.now())
    from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

    for token in OutstandingToken.objects.filter(user_id=usuario.pk).exclude(blacklistedtoken__isnull=False):
        BlacklistedToken.objects.get_or_create(token=token)
