"""Vigia da conexão do WhatsApp: e-mail ao Admin na queda/volta, status e reconexão por QR Code."""
from unittest import mock

from django.core import mail

from administrativo.services import conexao_whatsapp, whatsapp
from administrativo.tasks import vigiar_whatsapp
from tests.base import BaseAPITest, issue


class ClienteComEstado:
    def __init__(self, estado="open"):
        self.valor = estado

    def estado(self):
        if self.valor == "erro":
            raise whatsapp.WhatsAppIndisponivel("fora do ar")
        return self.valor

    def conectar(self):
        return {"qrcode": "data:image/png;base64,AAA", "codigo": "ABCD-1234"}


@issue("api")
class ConexaoWhatsAppTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cliente_wa = ClienteComEstado()
        patch = mock.patch("administrativo.services.whatsapp.get_cliente", return_value=self.cliente_wa)
        patch.start()
        self.addCleanup(patch.stop)

    def test_conectado_nao_manda_email(self):
        vigiar_whatsapp()
        vigiar_whatsapp()
        self.assertEqual(len(mail.outbox), 0)

    def test_queda_avisa_admin_uma_vez_e_volta_avisa_de_novo(self):
        vigiar_whatsapp()
        self.cliente_wa.valor = "close"
        vigiar_whatsapp()
        vigiar_whatsapp()
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["admin@paroquia.org"])
        self.assertIn("desconectado", mail.outbox[0].subject)
        self.cliente_wa.valor = "open"
        vigiar_whatsapp()
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("reconectado", mail.outbox[1].subject)

    def test_gateway_fora_do_ar_conta_como_desconectado(self):
        self.cliente_wa.valor = "erro"
        dados = conexao_whatsapp.verificar()
        self.assertFalse(dados["conectado"])
        self.assertEqual(dados["estado"], "inacessivel")
        self.assertEqual(len(mail.outbox), 1)

    def test_status_padre_e_admin_podem_coordenador_nao(self):
        self.assertStatus(self.cliente(self.padre).get("/api/whatsapp/status/"), 200)
        self.assertStatus(self.cliente(self.admin).get("/api/whatsapp/status/"), 200)
        self.assertProibido(self.cliente(self.coord).get("/api/whatsapp/status/"))
        self.assertNaoAutenticado(self.cliente().get("/api/whatsapp/status/"))

    def test_reconectar_so_admin_e_devolve_qrcode(self):
        self.cliente_wa.valor = "close"
        self.assertProibido(self.cliente(self.padre).post("/api/whatsapp/reconectar/"))
        r = self.cliente(self.admin).post("/api/whatsapp/reconectar/")
        self.assertStatus(r, 200)
        self.assertTrue(r.data["qrcode"].startswith("data:image"))
        self.assertEqual(r.data["codigo"], "ABCD-1234")

    def test_reconectar_quando_ja_conectado_nao_gera_qrcode(self):
        r = self.cliente(self.admin).post("/api/whatsapp/reconectar/")
        self.assertTrue(r.data["conectado"])
        self.assertEqual(r.data["qrcode"], "")


@issue("api")
class FalhaNoEnvioTest(BaseAPITest):
    def test_falha_ao_enviar_confere_a_conexao_na_hora(self):
        from urllib.error import URLError

        with mock.patch("administrativo.services.conexao_whatsapp.verificar") as verificar, \
                mock.patch("administrativo.services.whatsapp.urlopen", side_effect=URLError("fora")), \
                self.settings(EVOLUTION_API_URL="http://evo", EVOLUTION_API_INSTANCE="i", EVOLUTION_API_KEY="k"):
            cliente = whatsapp.EvolutionApiWhatsAppClient()
            for _ in range(3):
                with self.assertRaises(whatsapp.WhatsAppIndisponivel):
                    cliente.enviar("+5563999990000", "oi")
        self.assertEqual(verificar.call_count, 1)  # uma conferência por minuto, não uma por mensagem
