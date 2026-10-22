"""Gateway de WhatsApp (#S1-BE-04 / #S4-BE-01).

O resto do sistema pega o cliente sempre por ``get_cliente()``; assim os testes trocam
por um falso e, na S4-BE-01, entra o EvolutionApiWhatsAppClient sem mudar quem envia.
"""

import logging
from abc import ABC, abstractmethod

from ..utils import calcular_idade

logger = logging.getLogger(__name__)

MAIORIDADE = 18


class WhatsAppService(ABC):
    """Interface de envio de mensagens."""

    @abstractmethod
    def enviar(self, telefone, texto):
        """Envia ``texto`` para ``telefone``. Devolve True se aceito para entrega."""


class ConsoleWhatsAppClient(WhatsAppService):
    """Cliente de desenvolvimento: só mostra a mensagem no terminal e nos logs."""

    def enviar(self, telefone, texto):
        saida = f"[WhatsApp] para {telefone}:\n{texto}"
        print(saida)
        logger.info(saida)
        return True


def get_cliente():
    return ConsoleWhatsAppClient()


def e_menor(membro):
    return calcular_idade(membro.data_nascimento) < MAIORIDADE


def destinatario(membro):
    """Telefone que recebe a mensagem: o do responsável legal se o membro for menor (RN-11)."""
    if e_menor(membro):
        responsavel = membro.responsavel
        return responsavel.telefone if responsavel else ""
    return membro.telefone
