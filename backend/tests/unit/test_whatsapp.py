"""Unitários do gateway de WhatsApp (#S4-BE-01) e do roteamento para o responsável (#S1-BE-04).

Checklist S4-BE-01: interface abstrata WhatsAppService com ConsoleWhatsAppClient e
EvolutionApiWhatsAppClient; roteamento: menor -> telefone do responsável.
Critério: em desenvolvimento, as mensagens são impressas legivelmente no terminal/logs.
"""

import io
import logging
from contextlib import redirect_stdout
from unittest.mock import patch

from django.test import SimpleTestCase, TestCase, override_settings

from .. import fabricas as f
from ..base import issue
from ..interfaces import carregar


class _Captura(logging.Handler):
    def __init__(self):
        super().__init__(logging.DEBUG)
        self.linhas = []

    def emit(self, record):
        self.linhas.append(record.getMessage())


@issue("s4-be-01", "unit")
class GatewayTest(SimpleTestCase):
    def test_servico_abstrato_nao_instancia(self):
        with self.assertRaises(TypeError):
            carregar("WhatsAppService")()

    def test_clientes_implementam_a_interface(self):
        base = carregar("WhatsAppService")
        self.assertTrue(issubclass(carregar("ConsoleWhatsAppClient"), base))
        self.assertTrue(issubclass(carregar("EvolutionApiWhatsAppClient"), base))

    def test_console_mostra_a_mensagem_legivel(self):
        """Critério: em dev, a mensagem aparece legível no terminal ou nos logs."""
        captura, saida = _Captura(), io.StringIO()
        raiz = logging.getLogger()
        nivel = raiz.level
        raiz.addHandler(captura)
        raiz.setLevel(logging.DEBUG)
        try:
            with redirect_stdout(saida):
                ok = carregar("ConsoleWhatsAppClient")().enviar("+5563999990001", "Paz e bem, Pedro! Missa às 7h.")
        finally:
            raiz.removeHandler(captura)
            raiz.setLevel(nivel)
        texto = saida.getvalue() + "\n".join(captura.linhas)
        self.assertIn("Paz e bem, Pedro! Missa às 7h.", texto)
        self.assertIn("5563999990001", texto)
        self.assertNotEqual(ok, False)

    def test_get_cliente_devolve_um_whatsapp_service(self):
        self.assertIsInstance(carregar("get_cliente")(), carregar("WhatsAppService"))

    @override_settings(EVOLUTION_API_URL="https://gateway.example.test", EVOLUTION_API_INSTANCE="teste",
                       EVOLUTION_API_KEY="chave-ficticia")
    def test_evolution_com_http_mockado(self):
        import json
        cliente = carregar("EvolutionApiWhatsAppClient")()
        with patch("administrativo.services.whatsapp.urlopen") as http:
            http.return_value.__enter__.return_value.status = 201
            self.assertTrue(cliente.enviar("+5563999990001", "Paz e bem"))
            request = http.call_args.args[0]
            self.assertEqual(request.full_url, "https://gateway.example.test/message/sendText/teste")
            self.assertEqual(json.loads(request.data), {"number": "5563999990001", "text": "Paz e bem"})
            self.assertTrue(cliente.enviar_documento("+5563999990001", b"%PDF", "escala.pdf", "Escala"))
            corpo = json.loads(http.call_args.args[0].data)
            self.assertEqual(corpo["mimetype"], "application/pdf")
            self.assertEqual(corpo["fileName"], "escala.pdf")
            self.assertEqual(corpo["media"], "JVBERg==")


@issue("s4-be-01", "unit")
class NormalizacaoTelefoneTest(SimpleTestCase):
    def test_formatos_viram_digitos_com_ddi(self):
        from administrativo.services.whatsapp import normalizar_telefone
        for entrada in ("+55 (63) 99208-9058", "(63) 99208-9058", "63992089058", "5563992089058"):
            self.assertEqual(normalizar_telefone(entrada), "5563992089058")
        self.assertEqual(normalizar_telefone("(63) 9208-9058"), "556392089058")

    @override_settings(EVOLUTION_API_URL="https://gateway.example.test", EVOLUTION_API_INSTANCE="teste",
                       EVOLUTION_API_KEY="chave-ficticia")
    def test_erro_http_vira_whatsapp_indisponivel(self):
        import io as _io
        from urllib.error import HTTPError

        from administrativo.services.whatsapp import WhatsAppIndisponivel
        erro = HTTPError("u", 400, "Bad Request", {}, _io.BytesIO(b'{"exists":false}'))
        with patch("administrativo.services.whatsapp.urlopen", side_effect=erro):
            with self.assertRaises(WhatsAppIndisponivel):
                carregar("EvolutionApiWhatsAppClient")().enviar("63992089058", "Paz e bem")


@issue("s1-be-04", "s4-be-01", "uc7.1-rn-15", "uc1.6-rn-11", "unit")
class DestinatarioTest(TestCase):
    def setUp(self):
        self.cor = f.pastoral("Coroinhas")
        self.destinatario = carregar("destinatario")

    def test_adulto_recebe_no_proprio_telefone(self):
        self.assertEqual(self.destinatario(f.membro("João", self.cor, telefone="+5563999990014")), "+5563999990014")

    def test_menor_recebe_no_telefone_do_responsavel(self):
        m = f.menor("Pedro", self.cor, telefone="+5563999990001", resp=f.responsavel("Ana", "+5563999990002"))
        self.assertEqual(self.destinatario(m), "+5563999990002")
