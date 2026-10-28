"""Gateway de WhatsApp (#S1-BE-04 / #S4-BE-01).

O resto do sistema pega o cliente sempre por ``get_cliente()``; assim os testes trocam
por um falso e, na S4-BE-01, entra o EvolutionApiWhatsAppClient sem mudar quem envia.
"""

import base64
import json
import logging
from abc import ABC, abstractmethod
from urllib.request import Request, urlopen

from django.conf import settings

from ..utils import calcular_idade

logger = logging.getLogger(__name__)

MAIORIDADE = 18


class WhatsAppService(ABC):
    """Interface de envio de mensagens."""

    @abstractmethod
    def enviar(self, telefone, texto):
        """Envia ``texto`` para ``telefone``. Devolve True se aceito para entrega."""

    def enviar_documento(self, telefone, arquivo, nome, legenda):
        raise NotImplementedError("O cliente deve implementar o envio de documentos.")


class ConsoleWhatsAppClient(WhatsAppService):
    """Cliente de desenvolvimento: só mostra a mensagem no terminal e nos logs."""

    def enviar(self, telefone, texto):
        saida = f"[WhatsApp] para {telefone}:\n{texto}"
        print(saida)
        logger.info(saida)
        return True

    def enviar_documento(self, telefone, arquivo, nome, legenda):
        # Stub: confirma o documento gerado sem despejar bytes ou tokens nos logs.
        return self.enviar(telefone, f"{legenda} ({nome}, {len(arquivo)} bytes)")


class EvolutionApiWhatsAppClient(WhatsAppService):
    """Cliente HTTP Evolution v2. Não registra conteúdo ou credenciais em logs."""

    def _post(self, rota, corpo):
        if not all((settings.EVOLUTION_API_URL, settings.EVOLUTION_API_INSTANCE, settings.EVOLUTION_API_KEY)):
            raise RuntimeError("Configure o gateway Evolution antes de enviar mensagens.")
        url = f"{settings.EVOLUTION_API_URL.rstrip('/')}/message/{rota}/{settings.EVOLUTION_API_INSTANCE}"
        request = Request(url, data=json.dumps(corpo).encode(),
                          headers={"Content-Type": "application/json", "apikey": settings.EVOLUTION_API_KEY}, method="POST")
        with urlopen(request, timeout=20) as response:
            return response.status < 300

    def enviar(self, telefone, texto):
        return self._post("sendText", {"number": telefone, "text": texto})

    def enviar_documento(self, telefone, arquivo, nome, legenda):
        return self._post("sendMedia", {"number": telefone, "mediatype": "document", "mimetype": "application/pdf",
                                        "media": base64.b64encode(arquivo).decode(), "fileName": nome, "caption": legenda})


def get_cliente():
    if settings.WHATSAPP_BACKEND == "evolution":
        return EvolutionApiWhatsAppClient()
    if settings.WHATSAPP_BACKEND != "console":
        raise RuntimeError("WHATSAPP_BACKEND inválido.")
    return ConsoleWhatsAppClient()


def e_menor(membro):
    return calcular_idade(membro.data_nascimento) < MAIORIDADE


def destinatario(membro):
    """Telefone que recebe a mensagem: o do responsável legal se o membro for menor (RN-11)."""
    if e_menor(membro):
        responsavel = membro.responsavel
        return responsavel.telefone if responsavel else ""
    return membro.telefone
