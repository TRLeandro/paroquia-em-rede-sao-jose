from datetime import date


def calcular_idade(data_nascimento, hoje=None):
    if data_nascimento is None:
        return None
    hoje = hoje or date.today()
    return hoje.year - data_nascimento.year - (
        (hoje.month, hoje.day) < (data_nascimento.month, data_nascimento.day)
    )
