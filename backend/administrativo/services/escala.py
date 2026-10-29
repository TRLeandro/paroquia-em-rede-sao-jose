"""Rodízio determinístico: menos participações, FIFO e identificador."""
from django.db.models import Count

from ..models import Disponibilidade, Escalacao, Membro


def alocar_vagas(candidatos, vagas):
    vistos, escolhidos = set(), []
    for c in sorted(candidatos, key=lambda c: (c["historico"], c["data_envio"], c["membro_id"])):
        if len(escolhidos) >= vagas:
            break
        if c["membro_id"] not in vistos:
            escolhidos.append(c)
            vistos.add(c["membro_id"])
    return escolhidos


def gerar_previa(mes, pastoral_id=None):
    # Preserva convocação direta e ajustes manuais. A repetição só preenche vagas restantes.
    for missa in mes.missas.order_by("data", "pk"):
        vagas = missa.vagas.all()
        if pastoral_id:
            vagas = vagas.filter(pastoral_id=pastoral_id)
        for vaga in vagas:
            respostas = Disponibilidade.objects.filter(
                missa=missa, membro__pastoral=vaga.pastoral,
                membro__ativo=True, membro__status_aprovacao="APROVADO", membro__data_consentimento_lgpd__isnull=False,
            ).select_related("membro")
            historicos = dict(Membro.objects.filter(pastoral=vaga.pastoral).annotate(
                total=Count("escalacoes")).values_list("pk", "total"))
            candidatos = [{"membro_id": d.membro_id, "historico": historicos[d.membro_id],
                           "data_envio": d.data_resposta} for d in respostas]
            existentes = Escalacao.objects.filter(missa=missa, membro__pastoral=vaga.pastoral)
            ids = set(existentes.values_list("membro_id", flat=True))
            candidatos = [c for c in candidatos if c["membro_id"] not in ids]
            for c in alocar_vagas(candidatos, max(0, vaga.vagas - len(ids))):
                Escalacao.objects.create(missa=missa, membro_id=c["membro_id"])
