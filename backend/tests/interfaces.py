"""Onde os testes procuram cada peça do backend.

Os testes foram escritos ANTES do código (TDD), a partir das issues. Para não
amarrar a suíte a nomes que ainda não existem, todo import de código da
aplicação passa por aqui, de forma preguiçosa (só na hora do uso).

- Nome que a issue já define (ex.: ``IsPadreOrAdmin``, ``ConsoleWhatsAppClient``)
  está marcado com [ISSUE].
- Nome que a issue não define é uma PROPOSTA [PROPOSTA]. Se a equipe
  implementar com outro nome ou em outro módulo, basta trocar o caminho
  AQUI — nenhum teste precisa mudar.

Enquanto a peça não existe, o teste falha com a mensagem
"Ainda não implementado: <caminho> (<issue>)" — é o vermelho do TDD.
"""

import importlib

CAMINHOS = {
    # ---------------------------------------------------------------- modelos (S1–S3)
    "Pessoa": ("administrativo.models.Pessoa", "S1-BE-02", "DIAGRAMA"),
    "Pastoral": ("administrativo.models.Pastoral", "S1-BE-02", "DIAGRAMA"),
    "Usuario": ("administrativo.models.Usuario", "S1-BE-02", "ISSUE"),
    "ConflitoDeVersao": ("administrativo.models.ConflitoDeVersao", "S1-BE-02", "PROPOSTA"),
    "Membro": ("administrativo.models.Membro", "S1-BE-03", "ISSUE"),
    "ResponsavelLegal": ("administrativo.models.ResponsavelLegal", "S1-BE-03", "ISSUE"),
    "CalendarioLiturgico": ("administrativo.models.CalendarioLiturgico", "S2-BE-01", "ISSUE"),
    "ConfiguracaoTipoMissa": ("administrativo.models.ConfiguracaoTipoMissa", "S2-BE-02", "ISSUE"),
    "Missa": ("administrativo.models.Missa", "S2-BE-02", "ISSUE"),
    "EscalaMes": ("administrativo.models.EscalaMes", "S3-BE-03", "ISSUE"),
    "Disponibilidade": ("administrativo.models.Disponibilidade", "S3-BE-01", "ISSUE"),
    "Escalacao": ("administrativo.models.Escalacao", "S3-BE-02", "ISSUE"),
    # ---------------------------------------------------------------- permissões (S1-BE-02)
    "IsPadreOrAdmin": ("administrativo.permissions.IsPadreOrAdmin", "S1-BE-02", "ISSUE"),
    "IsCoordenadorOfPastoral": ("administrativo.permissions.IsCoordenadorOfPastoral", "S1-BE-02", "ISSUE"),
    # ---------------------------------------------------------------- idade (S1-BE-03 / S1-BE-04)
    # calcular_idade(data_nascimento, hoje=None) -> int
    "calcular_idade": ("administrativo.utils.calcular_idade", "S1-BE-04", "PROPOSTA"),
    # ---------------------------------------------------------------- grade (S2-BE-02)
    # expandir_grade(ano, mes, regras) -> list[datetime] ordenada
    #   regras = [{"dia_semana": 0..6 (0 = domingo), "horario": time}]
    "expandir_grade": ("administrativo.services.grade.expandir_grade", "S2-BE-02", "PROPOSTA"),
    # ---------------------------------------------------------------- magic link (S3-BE-01)
    # gerar_token(membro, escala) -> str
    # validar_token(token) -> (membro_id, escala_id); levanta TokenInvalido / TokenExpirado
    "gerar_token": ("administrativo.services.magic_link.gerar_token", "S3-BE-01", "PROPOSTA"),
    "validar_token": ("administrativo.services.magic_link.validar_token", "S3-BE-01", "PROPOSTA"),
    "TokenInvalido": ("administrativo.services.magic_link.TokenInvalido", "S3-BE-01", "PROPOSTA"),
    "TokenExpirado": ("administrativo.services.magic_link.TokenExpirado", "S3-BE-01", "PROPOSTA"),
    # gerar_token_ciencia(escalacao) -> str   (link do lembrete/convocação)
    "gerar_token_ciencia": ("administrativo.services.magic_link.gerar_token_ciencia", "S4-BE-01", "PROPOSTA"),
    # ---------------------------------------------------------------- escala prévia (S3-BE-03)
    # alocar_vagas(candidatos, vagas) -> list[candidato] escolhidos, na ordem de prioridade
    #   candidato = {"membro_id": int, "historico": int, "data_envio": datetime}
    "alocar_vagas": ("administrativo.services.escala.alocar_vagas", "S3-BE-03", "PROPOSTA"),
    # ---------------------------------------------------------------- WhatsApp (S4-BE-01)
    "WhatsAppService": ("administrativo.services.whatsapp.WhatsAppService", "S4-BE-01", "ISSUE"),
    "ConsoleWhatsAppClient": ("administrativo.services.whatsapp.ConsoleWhatsAppClient", "S4-BE-01", "ISSUE"),
    "EvolutionApiWhatsAppClient": ("administrativo.services.whatsapp.EvolutionApiWhatsAppClient", "S4-BE-01", "ISSUE"),
    # get_cliente() -> WhatsAppService   (ponto único de onde o sistema pega o cliente;
    # os testes trocam por um falso para conferir o que foi enviado)
    "get_cliente": ("administrativo.services.whatsapp.get_cliente", "S4-BE-01", "PROPOSTA"),
    # destinatario(membro) -> str  telefone que recebe: o do responsável se menor
    "destinatario": ("administrativo.services.whatsapp.destinatario", "S1-BE-04 / S4-BE-01", "PROPOSTA"),
    # ---------------------------------------------------------------- Celery (S4-BE-03)
    "task_enviar_lembretes_24h": ("administrativo.tasks.enviar_lembretes_24h", "S4-BE-03", "ISSUE"),
    "task_encerrar_coletas_expiradas": ("administrativo.tasks.encerrar_coletas_expiradas", "S4-BE-03", "ISSUE"),
}

# Caminho usado com mock.patch para trocar o cliente de WhatsApp nos testes.
PATCH_GET_CLIENTE = CAMINHOS["get_cliente"][0]


class NaoImplementado(AssertionError):
    pass


def carregar(nome):
    """Importa a peça ``nome`` de CAMINHOS ou falha com mensagem clara."""
    caminho, issue, origem = CAMINHOS[nome]
    modulo, _, atributo = caminho.rpartition(".")
    try:
        return getattr(importlib.import_module(modulo), atributo)
    except (ImportError, AttributeError) as exc:
        raise NaoImplementado(f"Ainda não implementado: {caminho} ({issue}, nome {origem}) — {exc}") from None


def implementado(nome):
    try:
        carregar(nome)
        return True
    except NaoImplementado:
        return False
