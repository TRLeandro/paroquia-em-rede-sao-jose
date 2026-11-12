import io
from unittest import mock

from django.core import mail
from django.core.mail import get_connection
from django.test import SimpleTestCase, override_settings

from administrativo.services import whatsapp


class EspelhoWhatsAppTest(SimpleTestCase):
    @override_settings(DEBUG=True, WHATSAPP_BACKEND="evolution", WHATSAPP_NO_TERMINAL=True)
    def test_evolution_em_debug_com_espelho(self):
        cliente = whatsapp.get_cliente()
        self.assertIsInstance(cliente, whatsapp.EspelhoTerminalWhatsAppClient)
        with mock.patch.object(whatsapp.EvolutionApiWhatsAppClient, "enviar", return_value=True) as real, \
                mock.patch("builtins.print") as impresso:
            self.assertTrue(cliente.enviar("63999990000", "Olá"))
        real.assert_called_once_with("63999990000", "Olá")
        self.assertIn("Olá", impresso.call_args[0][0])

    @override_settings(DEBUG=True, WHATSAPP_BACKEND="evolution", WHATSAPP_NO_TERMINAL=False)
    def test_espelho_desligado(self):
        self.assertIsInstance(whatsapp.get_cliente(), whatsapp.EvolutionApiWhatsAppClient)

    @override_settings(DEBUG=False, WHATSAPP_BACKEND="evolution", WHATSAPP_NO_TERMINAL=True)
    def test_nunca_espelha_em_producao(self):
        self.assertIsInstance(whatsapp.get_cliente(), whatsapp.EvolutionApiWhatsAppClient)


class EspelhoEmailTest(SimpleTestCase):
    @override_settings(EMAIL_BACKEND_REAL="django.core.mail.backends.locmem.EmailBackend")
    def test_envia_e_mostra_no_terminal(self):
        conexao = get_connection("administrativo.email_backends.EspelhoTerminalEmailBackend")
        conexao.console.stream = io.StringIO()
        msg = mail.EmailMessage("Assunto", "Corpo", "a@x.com", ["b@x.com"])
        self.assertEqual(conexao.send_messages([msg]), 1)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Corpo", conexao.console.stream.getvalue())
