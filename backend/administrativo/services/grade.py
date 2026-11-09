from calendar import monthrange
from datetime import datetime

from django.utils import timezone


def expandir_grade(ano, mes, regras):
    resultado = []
    for dia in range(1, monthrange(ano, mes)[1] + 1):
        data_dia = datetime(ano, mes, dia).date()
        for regra in regras:
            data = datetime.combine(data_dia, regra["horario"])
            if (data.weekday() + 1) % 7 == regra["dia_semana"]:
                resultado.append(timezone.make_aware(data))
    return sorted(set(resultado))
