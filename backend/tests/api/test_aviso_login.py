"""Avisos de login concluído e limites dos metadados enviados por e-mail."""
import re
from datetime import datetime, timezone
from unittest import mock

from django.core import mail
from django.db import transaction
from django.test import override_settings

from administrativo.autenticacao import hash_segredo, vinculo
from administrativo.emails import _navegador, notificar_login
from administrativo.models import NavegadorConfiavel
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s1-be-02", "api")
@override_settings(MFA_EMAIL=False)
class AvisoLoginTest(BaseAPITest):
    def login(self, **headers):
        return self.cliente().post(
            "/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json", **headers,
        )

    def avisos(self):
        return [m for m in mail.outbox if m.subject == "Paróquia em Rede: novo acesso à sua conta"]

    def test_cada_login_envia_aviso_com_horario_de_brasilia(self):
        instante = datetime(2026, 11, 8, 2, 30, tzinfo=timezone.utc)
        with mock.patch("administrativo.emails.timezone.now", return_value=instante):
            r = self.login(REMOTE_ADDR="192.0.2.10", HTTP_USER_AGENT="Mozilla/5.0 Chrome/130.0 Safari/537.36")
        self.assertStatus(r, 200)
        aviso = self.avisos()[0]
        self.assertEqual(aviso.to, [self.padre.email])
        self.assertIn("07/11/2026 às 23:30:00 (horário de Brasília)", aviso.body)
        self.assertIn("192.0.2.10", aviso.body)
        self.assertIn("Navegador informado: Chrome", aviso.body)
        for segredo in (r.cookies["paroquia_access"].value, r.cookies["paroquia_refresh"].value, f.SENHA):
            self.assertNotIn(segredo, aviso.body)
        self.assertIn("Esqueci a senha", aviso.body)
        self.assertStatus(self.login(), 200)
        self.assertEqual(len(self.avisos()), 2)

    def test_senha_incorreta_nao_envia_aviso(self):
        r = self.cliente().post("/api/auth/login/", {"email": self.padre.email, "password": "incorreta"}, format="json")
        self.assertStatus(r, 401)
        self.assertEqual(self.avisos(), [])

    def test_refresh_nao_dispara_outro_aviso(self):
        tokens = self.login()
        c = self.cliente()
        c.cookies["paroquia_refresh"] = tokens.cookies["paroquia_refresh"].value
        r = c.post("/api/auth/refresh/", {}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(len(self.avisos()), 1)

    @override_settings(REST_FRAMEWORK={"NUM_PROXIES": 0})
    def test_conexao_direta_ignora_ip_encaminhado_e_limita_user_agent(self):
        self.login(REMOTE_ADDR="192.0.2.10", HTTP_X_FORWARDED_FOR="198.51.100.22",
                   HTTP_USER_AGENT="<script>texto malicioso</script>")
        corpo = self.avisos()[0].body
        self.assertIn("192.0.2.10", corpo)
        self.assertNotIn("198.51.100.22", corpo)
        self.assertNotIn("<script>", corpo)
        self.assertIn("Não identificado", corpo)

    @override_settings(REST_FRAMEWORK={"NUM_PROXIES": 1})
    def test_proxy_configurado_utiliza_ultimo_ip_validado(self):
        self.login(REMOTE_ADDR="172.18.0.2", HTTP_X_FORWARDED_FOR="198.51.100.22, 192.0.2.10")
        self.assertIn("192.0.2.10", self.avisos()[0].body)
        self.assertNotIn("198.51.100.22", self.avisos()[0].body)

    @override_settings(REST_FRAMEWORK={"NUM_PROXIES": 1})
    def test_ip_invalido_nao_e_reproduzido(self):
        self.login(HTTP_X_FORWARDED_FOR="conteudo arbitrario")
        self.assertIn("Endereço IP: Não disponível", self.avisos()[0].body)
        self.assertNotIn("conteudo arbitrario", self.avisos()[0].body)

    def test_falha_do_broker_nao_bloqueia_login_nem_expoe_dados(self):
        with mock.patch("administrativo.tasks.enviar_aviso_login.delay", side_effect=OSError("segredo")):
            with self.assertLogs("administrativo.emails", level="WARNING") as logs:
                self.assertStatus(self.login(), 200)
        self.assertNotIn("segredo", str(logs.output))
        self.assertNotIn(self.padre.email, str(logs.output))

    def test_falha_do_smtp_nao_bloqueia_login_nem_expoe_dados(self):
        with mock.patch("administrativo.emails.send_mail", side_effect=OSError("segredo")):
            with self.assertLogs("administrativo.tasks", level="WARNING") as logs:
                self.assertStatus(self.login(), 200)
        self.assertNotIn("segredo", str(logs.output))

    def test_aviso_so_e_agendado_apos_commit_e_cancelado_no_rollback(self):
        from rest_framework.test import APIRequestFactory

        request = APIRequestFactory().post("/api/auth/login/")
        with mock.patch("administrativo.tasks.enviar_aviso_login.delay") as enviar:
            with self.captureOnCommitCallbacks(execute=True):
                with transaction.atomic():
                    notificar_login(self.padre, request)
                    self.assertFalse(enviar.called)
            self.assertEqual(enviar.call_count, 1)
            with self.captureOnCommitCallbacks(execute=True):
                try:
                    with transaction.atomic():
                        notificar_login(self.padre, request)
                        raise ValueError("rollback fictício")
                except ValueError:
                    pass
            self.assertEqual(enviar.call_count, 1)

    @override_settings(MFA_EMAIL=True, MFA_DISPOSITIVO_HORAS=24)
    def test_aviso_apenas_depois_do_codigo_e_tambem_em_navegador_confiavel(self):
        desafio = self.login().data["desafio"]
        codigo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        self.assertEqual(self.avisos(), [])
        r = self.cliente().post("/api/auth/login/codigo/", {"desafio": desafio, "codigo": codigo, "lembrar": True}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(len(self.avisos()), 1)
        self.assertNotIn(codigo, self.avisos()[0].body)
        dispositivo = r.cookies["paroquia_navegador"].value
        c = self.cliente()
        c.cookies["paroquia_navegador"] = dispositivo
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        self.assertStatus(r, 200)
        self.assertIn("paroquia_access", r.cookies)
        self.assertEqual(len(self.avisos()), 2)
        r = self.cliente().post("/api/auth/login/codigo/", {"desafio": desafio, "codigo": codigo}, format="json")
        self.assertStatus(r, 401, 403)
        self.assertEqual(len(self.avisos()), 2)

    @override_settings(MFA_EMAIL=True, MFA_DISPOSITIVO_HORAS=24)
    def test_confiar_nao_dispensa_senha_e_expira(self):
        from datetime import timedelta

        from django.utils import timezone as tz
        segredo = "navegador-ficticio"
        NavegadorConfiavel.objects.create(usuario=self.padre, segredo_hash=hash_segredo(segredo),
            vinculo=vinculo(self.padre), expira_em=tz.now() - timedelta(seconds=1))
        c = self.cliente()
        c.cookies["paroquia_navegador"] = segredo
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        self.assertTrue(r.data["mfa_required"])
        self.assertEqual(self.avisos(), [])

    def test_nomes_de_navegador_respeitam_marcadores_especificos(self):
        for agente, nome in (("Chrome/130 Safari/537 Edg/130", "Edge"),
                             ("Chrome/130 Safari/537 OPR/110", "Opera"),
                             ("Firefox/130", "Firefox"), ("FxiOS/130 Safari/605", "Firefox"),
                             ("CriOS/130 Safari/605", "Chrome"), ("Version/18 Safari/605", "Safari"),
                             ("", "Não identificado")):
            with self.subTest(agente=agente):
                self.assertEqual(_navegador(agente), nome)

    @override_settings(MFA_EMAIL=True)
    def test_codigo_incorreto_nao_envia_aviso(self):
        desafio = self.login().data["desafio"]
        codigo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        errado = "000000" if codigo != "000000" else "111111"
        r = self.cliente().post("/api/auth/login/codigo/", {"desafio": desafio, "codigo": errado}, format="json")
        self.assertStatus(r, 401, 403)
        self.assertEqual(self.avisos(), [])

    def test_fila_preserva_horario_e_destinatario_do_evento(self):
        instante = datetime(2026, 11, 8, 2, 30, tzinfo=timezone.utc)
        with mock.patch("administrativo.tasks.enviar_aviso_login.delay") as enviar:
            with mock.patch("administrativo.emails.timezone.now", return_value=instante):
                self.assertStatus(self.login(), 200)
        self.assertEqual(enviar.call_count, 1)
        dados = enviar.call_args.kwargs
        self.assertEqual(dados["horario"], "07/11/2026 às 23:30:00")
        self.assertEqual(dados["email"], self.padre.email)
        self.assertEqual(set(dados), {"horario", "email", "ip", "navegador"})
