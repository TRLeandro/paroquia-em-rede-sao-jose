"""Unitários do gateway de WhatsApp (#S4-BE-01) e do roteamento para o responsável (#S1-BE-04).

Checklist S4-BE-01: interface abstrata WhatsAppService com ConsoleWhatsAppClient e
EvolutionApiWhatsAppClient; roteamento: menor -> telefone do responsável.
Critério: em desenvolvimento, as mensagens são impressas legivelmente no terminal/logs.
"""

import io
import logging
from contextlib import redirect_stdout

from django.test import SimpleTestCase, TestCase

from .. import fabricas as f
from ..base import issue, lacuna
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

    @lacuna("A issue não define a configuração do EvolutionApiWhatsAppClient (URL, instância, chave) nem a "
            "biblioteca HTTP; sem isso não dá para mockar o cliente HTTP de forma estável.")
    def test_evolution_com_http_mockado(self):
        pass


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
