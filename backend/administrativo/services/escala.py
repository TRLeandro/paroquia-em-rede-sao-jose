"""Algoritmos de escalação.

RODIZIO (padrão da prévia): menos participações, depois quem respondeu primeiro.
FIFO: só a ordem de resposta da disponibilidade (first in, first out).
"""
import random

from django.db.models import Count

from ..models import Disponibilidade, Escalacao, Membro

ALGORITMOS = {
    "RODIZIO": lambda c: (c["historico"], c["data_envio"], c["membro_id"]),
    "FIFO": lambda c: (c["data_envio"], c["membro_id"]),
}


def alocar_vagas(candidatos, vagas, algoritmo="RODIZIO"):
    vistos, escolhidos = set(), []
    for c in sorted(candidatos, key=ALGORITMOS[algoritmo]):
        if len(escolhidos) >= vagas:
            break
        if c["membro_id"] not in vistos:
            escolhidos.append(c)
            vistos.add(c["membro_id"])
    return escolhidos


def sortear_funcoes(membros, pastoral_id, ocupadas=(), tipo_missa=None):
    """Sorteia uma função para cada membro entre as que ele sabe exercer (habilidades).

    Não repete função na mesma missa: quem não tiver função livre fica sem função.
    Quem é mais restrito (menos habilidades) escolhe primeiro, para sobrar mais combinação.
    """
    habilidades = {}
    for membro_id, funcao_id, tipos in Membro.habilidades.through.objects.filter(
        membro_id__in=membros, funcaopastoral__pastoral_id=pastoral_id, funcaopastoral__ativa=True,
    ).values_list("membro_id", "funcaopastoral_id", "funcaopastoral__tipos_missa"):
        # Função que não existe nessa categoria de missa (ex.: Naveta fora de solenidade) fica de fora.
        if tipo_missa is None or tipo_missa in (tipos or []):
            habilidades.setdefault(membro_id, []).append(funcao_id)
    usadas = set(ocupadas)
    escolhidas = {}
    for membro_id in sorted(membros, key=lambda m: (len(habilidades.get(m, [])), random.random())):
        livres = [f for f in habilidades.get(membro_id, []) if f not in usadas]
        if livres:
            escolhidas[membro_id] = random.choice(livres)
            usadas.add(escolhidas[membro_id])
    return escolhidas


def gerar_previa(mes, pastoral_id=None, algoritmo="RODIZIO"):
    # Preserva convocação direta e ajustes manuais. A repetição só preenche vagas restantes.
    pastorais = [pastoral_id] if isinstance(pastoral_id, int) else pastoral_id
    # Missa de última hora já foi montada na convocação direta: fica fora do algoritmo.
    for missa in mes.missas.exclude(escalacoes__convocacao_direta=True).order_by("data", "pk"):
        vagas = missa.vagas.all()
        if pastoral_id:
            vagas = vagas.filter(pastoral_id__in=pastorais)
        for vaga in vagas:
            respostas = Disponibilidade.objects.filter(
                missa=missa, membro__pastoral_id=vaga.pastoral_id,
                membro__ativo=True, membro__status_aprovacao="APROVADO", membro__data_consentimento_lgpd__isnull=False,
            ).values_list("membro_id", "data_resposta")
            historicos = dict(Membro.objects.filter(pastoral_id=vaga.pastoral_id).annotate(
                total=Count("escalacoes")).values_list("pk", "total"))
            candidatos = [{"membro_id": membro_id, "historico": historicos[membro_id],
                           "data_envio": data_resposta} for membro_id, data_resposta in respostas]
            existentes = Escalacao.objects.filter(missa=missa, membro__pastoral_id=vaga.pastoral_id)
            ids = set(existentes.values_list("membro_id", flat=True))
            candidatos = [c for c in candidatos if c["membro_id"] not in ids]
            novos = [c["membro_id"] for c in alocar_vagas(candidatos, max(0, vaga.vagas - len(ids)), algoritmo)]
            if not novos:
                continue
            ocupadas = set(existentes.exclude(funcao=None).values_list("funcao_id", flat=True))
            funcoes = sortear_funcoes(novos, vaga.pastoral_id, ocupadas, missa.tipo_missa)
            Escalacao.objects.bulk_create(
                [Escalacao(missa=missa, membro_id=m, funcao_id=funcoes.get(m)) for m in novos])


def aplicar_algoritmo(mes, algoritmo, pastoral_id=None):
    """Refaz a escala do mês com o algoritmo escolhido.

    Remove as escalações montadas (automáticas e manuais) do escopo e preenche de novo.
    Convocações de última hora ficam como estão.
    """
    antigas = Escalacao.objects.filter(missa__escala_mes=mes, convocacao_direta=False)
    if pastoral_id:
        antigas = antigas.filter(membro__pastoral_id__in=[pastoral_id] if isinstance(pastoral_id, int) else pastoral_id)
    antigas.delete()
    gerar_previa(mes, pastoral_id, algoritmo)
