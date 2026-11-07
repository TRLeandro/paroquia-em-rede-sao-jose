"""Integração contra dois Caddy locais; instruções em deploy/README.md."""
import base64
import os
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen


@unittest.skipUnless(os.getenv("HEALTH_TEST_URL") and os.getenv("HEALTH_TEST_BLOCKED_URL"), "Caddy de teste não iniciado")
class MonitoramentoProxyTest(unittest.TestCase):
    def consultar(self, base, credencial=None, metodo="GET", headers=None):
        cabecalhos = dict(headers or {})
        if credencial:
            cabecalhos["Authorization"] = "Basic " + base64.b64encode(credencial.encode()).decode()
        request = Request(base + "/api/health/", method=metodo, headers=cabecalhos)
        try:
            resposta = urlopen(request, timeout=5)
        except HTTPError as erro:
            resposta = erro
        with resposta:
            return resposta.status, resposta.headers, resposta.read()

    def test_exige_credencial(self):
        for credencial in (None, "monitoramento:incorreta"):
            self.assertEqual(self.consultar(os.environ["HEALTH_TEST_URL"], credencial)[0], 401)

    def test_ip_e_credencial_validos(self):
        status, headers, corpo = self.consultar(os.environ["HEALTH_TEST_URL"], "monitoramento:SenhaFicticiaTeste")
        self.assertEqual(status, 200)
        self.assertIn("no-store", headers["Cache-Control"])
        self.assertEqual(corpo, b'{"status":"ok"}')

    def test_ip_nao_autorizado_mesmo_com_senha_e_cabecalhos_falsos(self):
        for headers in ({}, {"CF-Connecting-IP": "192.0.2.1", "X-Forwarded-For": "192.0.2.1"}):
            status, resposta_headers, _ = self.consultar(
                os.environ["HEALTH_TEST_BLOCKED_URL"], "monitoramento:SenhaFicticiaTeste", headers=headers,
            )
            self.assertEqual(status, 403)
            self.assertIn("no-store", resposta_headers["Cache-Control"])

    def test_bloqueia_escrita(self):
        self.assertEqual(self.consultar(os.environ["HEALTH_TEST_URL"], "monitoramento:SenhaFicticiaTeste", "POST")[0], 405)


if __name__ == "__main__":
    unittest.main()
