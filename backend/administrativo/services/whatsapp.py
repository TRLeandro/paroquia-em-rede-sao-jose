"""Gateway de WhatsApp (#S1-BE-04 / #S4-BE-01).

O resto do sistema pega o cliente sempre por ``get_cliente()``; assim os testes trocam
por um falso e, na S4-BE-01, entra o EvolutionApiWhatsAppClient sem mudar quem envia.
"""

import base64
import json
import logging
import re
from abc import ABC, abstractmethod
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.conf import settings

from ..utils import calcular_idade

logger = logging.getLogger(__name__)

MAIORIDADE = 18


class WhatsAppIndisponivel(Exception):
    """O gateway recusou ou não respondeu ao envio."""


def normalizar_telefone(telefone):
    """Deixa só dígitos e acrescenta o DDI 55 quando vier apenas DDD + número."""
    digitos = re.sub(r"\D", "", telefone or "")
    if len(digitos) in (10, 11):
        digitos = "55" + digitos
    return digitos


class WhatsAppService(ABC):
    """Interface de envio de mensagens."""

    @abstractmethod
    def enviar(self, telefone, texto):
        """Envia ``texto`` para ``telefone``. Devolve True se aceito para entrega."""

    def enviar_documento(self, telefone, arquivo, nome, legenda):
        raise NotImplementedError("O cliente deve implementar o envio de documentos.")

    def estado(self):
        """Estado da conexão com o WhatsApp: "open" (conectado), "close" ou "connecting"."""
        return "open"

    def conectar(self):
        """Pede um novo pareamento. Devolve {"qrcode": data-URL ou "", "codigo": código de pareamento ou ""}."""
        raise WhatsAppIndisponivel("Este cliente não precisa de pareamento.")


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


def _conferir_conexao_apos_falha():
    """Um envio falhou: confere a conexão na hora, sem esperar o vigia de 5 minutos.

    No máximo uma conferência por minuto, para um disparo em massa não virar centenas de consultas.
    """
    from django.core.cache import cache

    if not cache.add("whatsapp:conferencia-apos-falha", 1, 60):
        return
    try:
        from .conexao_whatsapp import verificar

        verificar()
    except Exception:  # noqa: BLE001 - a conferência nunca pode atrapalhar o envio
        logger.exception("Falha ao conferir a conexão do WhatsApp após erro de envio.")


class EvolutionApiWhatsAppClient(WhatsAppService):
    """Cliente HTTP Evolution v2. Não registra conteúdo ou credenciais em logs."""

    def _post(self, rota, corpo):
        if not all((settings.EVOLUTION_API_URL, settings.EVOLUTION_API_INSTANCE, settings.EVOLUTION_API_KEY)):
            raise RuntimeError("Configure o gateway Evolution antes de enviar mensagens.")
        url = f"{settings.EVOLUTION_API_URL.rstrip('/')}/message/{rota}/{settings.EVOLUTION_API_INSTANCE}"
        request = Request(url, data=json.dumps(corpo).encode(),
                          headers={"Content-Type": "application/json", "apikey": settings.EVOLUTION_API_KEY}, method="POST")
        try:
            with urlopen(request, timeout=20) as response:
                return response.status < 300
        except HTTPError as erro:
            # Só status e trecho do corpo; o corpo da Evolution não traz a mensagem enviada.
            logger.warning("Evolution recusou %s (%s): %s", rota, erro.code, erro.read()[:300])
            _conferir_conexao_apos_falha()
            raise WhatsAppIndisponivel(f"Gateway recusou o envio ({erro.code}).") from erro
        except (URLError, OSError) as erro:
            logger.warning("Evolution inacessível em %s: %s", rota, erro)
            _conferir_conexao_apos_falha()
            raise WhatsAppIndisponivel("Gateway de WhatsApp inacessível.") from erro

    def _chamar(self, metodo, rota, corpo=None):
        """Chamada à API de instâncias; devolve (status, json)."""
        if not all((settings.EVOLUTION_API_URL, settings.EVOLUTION_API_INSTANCE, settings.EVOLUTION_API_KEY)):
            raise WhatsAppIndisponivel("Gateway Evolution não configurado.")
        url = f"{settings.EVOLUTION_API_URL.rstrip('/')}{rota}"
        dados = json.dumps(corpo).encode() if corpo is not None else None
        request = Request(url, data=dados, method=metodo,
                          headers={"Content-Type": "application/json", "apikey": settings.EVOLUTION_API_KEY})
        try:
            with urlopen(request, timeout=20) as response:
                return response.status, json.loads(response.read() or b"{}")
        except HTTPError as erro:
            try:
                return erro.code, json.loads(erro.read() or b"{}")
            except ValueError:
                return erro.code, {}
        except (URLError, OSError, ValueError) as erro:
            logger.warning("Evolution inacessível em %s: %s", rota, erro)
            raise WhatsAppIndisponivel("Gateway de WhatsApp inacessível.") from erro

    def estado(self):
        instancia = settings.EVOLUTION_API_INSTANCE
        status, dados = self._chamar("GET", f"/instance/connectionState/{instancia}")
        if status == 404:
            return "close"  # instância ainda não criada
        if status >= 300:
            raise WhatsAppIndisponivel(f"Gateway respondeu {status} ao consultar a conexão.")
        return (dados.get("instance") or {}).get("state") or dados.get("state") or "close"

    def conectar(self):
        instancia = settings.EVOLUTION_API_INSTANCE
        status, _ = self._chamar("GET", f"/instance/connectionState/{instancia}")
        if status == 404:
            status, dados = self._chamar("POST", "/instance/create",
                                         {"instanceName": instancia, "integration": "WHATSAPP-BAILEYS", "qrcode": True})
            if status >= 300:
                raise WhatsAppIndisponivel(f"Não foi possível criar a instância ({status}).")
        status, dados = self._chamar("GET", f"/instance/connect/{instancia}")
        if status >= 300:
            raise WhatsAppIndisponivel(f"Não foi possível gerar o QR Code ({status}).")
        qrcode = dados.get("base64") or (dados.get("qrcode") or {}).get("base64") or ""
        return {"qrcode": qrcode if qrcode.startswith("data:image") else "", "codigo": dados.get("pairingCode") or ""}

    def enviar(self, telefone, texto):
        return self._post("sendText", {"number": normalizar_telefone(telefone), "text": texto})

    def enviar_documento(self, telefone, arquivo, nome, legenda):
        return self._post("sendMedia", {"number": normalizar_telefone(telefone), "mediatype": "document", "mimetype": "application/pdf",
                                        "media": base64.b64encode(arquivo).decode(), "fileName": nome, "caption": legenda})


class EspelhoTerminalWhatsAppClient(WhatsAppService):
    """Envia pelo cliente real e também mostra a mensagem no terminal (só em DEBUG)."""

    def __init__(self, real):
        self.real = real
        self.console = ConsoleWhatsAppClient()

    def enviar(self, telefone, texto):
        self.console.enviar(telefone, texto)
        return self.real.enviar(telefone, texto)

    def enviar_documento(self, telefone, arquivo, nome, legenda):
        self.console.enviar_documento(telefone, arquivo, nome, legenda)
        return self.real.enviar_documento(telefone, arquivo, nome, legenda)

    def estado(self):
        return self.real.estado()

    def conectar(self):
        return self.real.conectar()


class ManualWhatsAppClient(WhatsAppService):
    """Cliente do modo manual: não faz rede nem registra mensagens, telefones ou tokens."""

    def enviar(self, telefone, texto):
        return True

    def enviar_documento(self, telefone, arquivo, nome, legenda):
        return True

    def estado(self):
        return "manual"

    def conectar(self):
        raise WhatsAppIndisponivel("Envio configurado em modo manual.")


def modo_whatsapp() -> str:
    """Retorna 'manual' quando o envio é feito pelo operador; senão 'automatico'."""
    return "manual" if settings.WHATSAPP_BACKEND == "manual" else "automatico"


def get_cliente():
    if settings.WHATSAPP_BACKEND == "manual":
        return ManualWhatsAppClient()
    if settings.WHATSAPP_BACKEND == "evolution":
        cliente = EvolutionApiWhatsAppClient()
        if getattr(settings, "WHATSAPP_NO_TERMINAL", False) and settings.DEBUG:
            return EspelhoTerminalWhatsAppClient(cliente)
        return cliente
    if settings.WHATSAPP_BACKEND != "console":
        raise RuntimeError("WHATSAPP_BACKEND inválido.")
    return ConsoleWhatsAppClient()


def e_menor(membro):
    idade = calcular_idade(membro.data_nascimento)
    return idade is not None and idade < MAIORIDADE


def destinatario(membro):
    """Telefone que recebe a mensagem: o do responsável legal se o membro for menor (RN-11)."""
    if e_menor(membro):
        responsavel = membro.responsavel
        return responsavel.telefone if responsavel else ""
    if membro.data_nascimento is None and membro.responsavel_id and not (membro.telefone or "").strip():
        return membro.responsavel.telefone
    return membro.telefone
