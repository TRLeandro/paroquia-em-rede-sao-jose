"""Algoritmos de escalação.

RODIZIO (padrão da prévia): menos participações, depois quem respondeu primeiro.
FIFO: só a ordem de resposta da disponibilidade (first in, first out).
"""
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


def gerar_previa(mes, pastoral_id=None, algoritmo="RODIZIO"):
    # Preserva convocação direta e ajustes manuais. A repetição só preenche vagas restantes.
    pastorais = [pastoral_id] if isinstance(pastoral_id, int) else pastoral_id
    for missa in mes.missas.order_by("data", "pk"):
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
            for c in alocar_vagas(candidatos, max(0, vaga.vagas - len(ids)), algoritmo):
                Escalacao.objects.create(missa=missa, membro_id=c["membro_id"])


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
