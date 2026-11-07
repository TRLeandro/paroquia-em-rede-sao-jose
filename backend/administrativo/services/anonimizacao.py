"""Anonimização de membros desligados ou que revogaram o consentimento LGPD.

As escalas e disponibilidades passadas continuam apontando para o registro (RN-08),
só que sem nenhum dado pessoal.
"""
from datetime import date

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

from ..models import Membro, Pessoa, Usuario

DATA_NEUTRA = date(1900, 1, 1)


def _limpar(pessoa_id, nome):
    Pessoa.objects.filter(pk=pessoa_id).update(
        nome_completo=nome, telefone="", data_nascimento=DATA_NEUTRA, ativo=False,
        data_consentimento_lgpd=None, anonimizar_em=None, anonimizado=True,
        data_atualizacao=timezone.now(),
    )


@transaction.atomic
def anonimizar(membro, vencido_em=None):
    """Apaga os dados pessoais do membro. Com `vencido_em` (rotina agendada), só apaga se,
    já com a linha travada, o agendamento ainda existir e estiver vencido: uma reativação
    feita depois da seleção dos vencidos cancela a anonimização."""
    membro = Membro.objects.select_for_update().get(pk=membro.pk)
    if membro.anonimizado:
        return membro
    if vencido_em is not None and (membro.anonimizar_em is None or membro.anonimizar_em > vencido_em):
        return membro
    if Usuario.objects.filter(pessoa_id__in=[membro.pk, membro.responsavel_id], is_superuser=True).exists():
        raise PermissionDenied("A Pessoa vinculada à raiz só pode ser alterada pelo terminal.")
    responsavel_id = membro.responsavel_id
    Membro.objects.filter(pk=membro.pk).update(responsavel=None)
    _limpar(membro.pk, f"Membro removido #{membro.pk}")
    # Coordenador desligado perde o login junto.
    Usuario.objects.filter(pessoa_id=membro.pk).delete()
    if responsavel_id and not Membro.objects.filter(responsavel_id=responsavel_id).exists():
        _limpar(responsavel_id, f"Responsável removido #{responsavel_id}")
    membro.refresh_from_db()
    return membro


def anonimizar_vencidos(agora=None):
    agora = agora or timezone.now()
    vencidos = list(Membro.objects.filter(anonimizado=False, anonimizar_em__lte=agora))
    return sum(anonimizar(m, vencido_em=agora).anonimizado for m in vencidos)
