"""Contrato mínimo de saúde; sem envios ou exposição de erros internos."""
from unittest.mock import patch

from django.core.cache import caches
from django.db import OperationalError
from django.test import TestCase, override_settings

from tests.base import issue


@issue("mvp-backend")
@override_settings(SECURE_SSL_REDIRECT=False)
class HealthTest(TestCase):
    def setUp(self):
        caches["health"].clear()

    def test_saudavel_sem_sessao_e_sem_cache(self):
        resposta = self.client.get("/api/health/")
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json(), {"status": "ok"})
        self.assertIn("no-store", resposta["Cache-Control"])
        self.assertEqual(resposta["Content-Type"], "application/json")

    def test_falha_nao_expoe_detalhes(self):
        with patch("django.db.connection.cursor", side_effect=OperationalError("detalhe interno fictício")):
            resposta = self.client.get("/api/health/")
        self.assertEqual(resposta.status_code, 503)
        self.assertEqual(resposta.json()["code"], "servico_indisponivel")
        self.assertNotIn("fictício", resposta.content.decode())
        self.assertIn("no-store", resposta["Cache-Control"])

    def test_metodos_de_escrita_negados(self):
        for metodo in ("post", "put", "patch", "delete"):
            with self.subTest(metodo=metodo):
                resposta = getattr(self.client, metodo)("/api/health/")
                self.assertEqual(resposta.status_code, 405)
                self.assertIn("no-store", resposta["Cache-Control"])

    def test_head_do_monitor(self):
        resposta = self.client.head("/api/health/")
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.content, b"")

    def test_limite_externo_sem_depender_do_cache_redis(self):
        with patch("django.db.connection.cursor"):
            for _ in range(60):
                self.assertEqual(self.client.get("/api/health/", REMOTE_ADDR="192.0.2.10").status_code, 200)
            resposta = self.client.get("/api/health/", REMOTE_ADDR="192.0.2.10")
        self.assertEqual(resposta.status_code, 429)
        self.assertIn("no-store", resposta["Cache-Control"])

    def test_healthcheck_interno_nao_esgota_limite_externo(self):
        with patch("django.db.connection.cursor"):
            for _ in range(61):
                self.assertEqual(self.client.get("/api/health/").status_code, 200)
