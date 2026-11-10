"""Prazos, reautenticação, isolamento entre contas e revogação por reutilização."""
import re
from datetime import timedelta
from unittest import mock

from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed

from administrativo import mfa
from administrativo.models import LimiteAutenticacao, NavegadorConfiavel, SessaoUsuario
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s1-be-02")
@override_settings(MFA_EMAIL=False, AUTH_COOKIE_SECURE=False)
class SegurancaContaTest(BaseAPITest):
    def entrar(self):
        c = self.cliente()
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        self.assertStatus(r, 200)
        return c, r
    def test_consultas_e_refresh_nao_renovam_inatividade(self):
        c, _ = self.entrar()
        antes = SessaoUsuario.objects.get().atividade_em
        for rota in ("/api/auth/me/", "/api/auth/atividade/", "/api/auth/seguranca/"):
            self.assertStatus(c.get(rota), 200)
        self.assertStatus(c.post("/api/auth/refresh/", {}, format="json"), 200)
        self.assertEqual(SessaoUsuario.objects.get().atividade_em, antes)

    def test_atividade_expirada_nao_pode_ser_restaurada(self):
        c, _ = self.entrar()
        SessaoUsuario.objects.update(atividade_em=timezone.now() - timedelta(minutes=30))
        for rota in ("/api/auth/atividade/", "/api/auth/refresh/"):
            self.assertStatus(c.post(rota, {}, format="json"), 401)
        self.assertIsNotNone(SessaoUsuario.objects.get().revogada_em)

    def test_interacao_renova_so_inatividade(self):
        c, _ = self.entrar()
        sessao = SessaoUsuario.objects.get()
        SessaoUsuario.objects.update(atividade_em=timezone.now() - timedelta(minutes=20))
        r = c.post("/api/auth/atividade/", {}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["expira_em"], sessao.expira_em)
        self.assertGreater(SessaoUsuario.objects.get().atividade_em, sessao.atividade_em)

    def test_tela_lista_so_sessoes_do_titular(self):
        c, _ = self.entrar()
        outro = self.cliente()
        outro.post("/api/auth/login/", {"email": self.admin.email, "password": f.SENHA}, format="json")
        r = c.get("/api/auth/seguranca/")
        self.assertEqual(len(r.data["sessoes"]), 1)
        self.assertTrue(r.data["sessoes"][0]["atual"])
        self.assertNotIn("refresh_jti", str(r.data))

    def test_encerrar_sessao_individual_preserva_as_demais_e_recusa_outra_conta(self):
        c, _ = self.entrar()
        alvo, _ = self.entrar()
        alvo_id = SessaoUsuario.objects.latest("pk").pk
        preservado, _ = self.entrar()
        admin = self.cliente()
        admin.post("/api/auth/login/", {"email": self.admin.email, "password": f.SENHA}, format="json")
        estrangeira = SessaoUsuario.objects.latest("pk").pk
        self.assertStatus(c.post("/api/auth/seguranca/", {"operacao": "encerrar_sessao", "sessao_id": estrangeira}, format="json"), 404)
        self.assertStatus(c.post("/api/auth/seguranca/", {"operacao": "encerrar_sessao", "sessao_id": alvo_id}, format="json"), 200)
        self.assertStatus(alvo.get("/api/auth/me/"), 401)
        self.assertStatus(preservado.get("/api/auth/me/"), 200)
        self.assertStatus(c.get("/api/auth/me/"), 200)
        self.assertStatus(admin.get("/api/auth/me/"), 200)

    def test_encerrar_sessao_atual_limpa_cookies_e_invalida_access(self):
        c, _ = self.entrar()
        identificador = SessaoUsuario.objects.get().pk
        r = c.post("/api/auth/seguranca/", {"operacao": "encerrar_sessao", "sessao_id": identificador}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.cookies["paroquia_access"].value, "")
        self.assertEqual(r.cookies["paroquia_refresh"].value, "")
        self.assertStatus(c.get("/api/auth/me/"), 401)

    def test_encerrar_outras_preserva_sessao_atual_e_outra_conta(self):
        c, _ = self.entrar()
        outro, _ = self.entrar()
        admin = self.cliente()
        admin.post("/api/auth/login/", {"email": self.admin.email, "password": f.SENHA}, format="json")
        self.assertStatus(c.post("/api/auth/seguranca/", {"operacao": "encerrar_outras"}, format="json"), 200)
        self.assertStatus(c.get("/api/auth/me/"), 200)
        self.assertStatus(outro.get("/api/auth/me/"), 401)
        self.assertStatus(admin.get("/api/auth/me/"), 200)

    def test_remove_todos_navegadores_sem_apagar_sessoes(self):
        c, _ = self.entrar()
        from administrativo.autenticacao import vinculo
        for i in range(2):
            NavegadorConfiavel.objects.create(usuario=self.padre, segredo_hash=str(i), vinculo=vinculo(self.padre),
                expira_em=timezone.now() + timedelta(days=1))
        self.assertEqual(c.get("/api/auth/seguranca/").data["navegadores_confiaveis"], 2)
        self.assertStatus(c.post("/api/auth/seguranca/", {"operacao": "remover_navegadores"}, format="json"), 200)
        self.assertFalse(NavegadorConfiavel.objects.filter(revogado_em__isnull=True).exists())
        self.assertStatus(c.get("/api/auth/me/"), 200)

    def test_confirmacao_antiga_exige_senha_e_nao_confirma_senha_errada(self):
        c, _ = self.entrar()
        SessaoUsuario.objects.update(confirmada_em=timezone.now() - timedelta(minutes=6))
        r = c.post("/api/auth/seguranca/", {"operacao": "encerrar_outras"}, format="json")
        self.assertStatus(r, 403)
        self.assertEqual(r.data["code"], "confirmacao_necessaria")
        self.assertStatus(c.post("/api/auth/confirmar/", {"password": "errada"}, format="json"), 401)
        self.assertStatus(c.post("/api/auth/confirmar/", {"password": f.SENHA}, format="json"), 200)
        self.assertStatus(c.post("/api/auth/seguranca/", {"operacao": "encerrar_outras"}, format="json"), 200)

    def test_gravacao_de_acessos_exige_confirmacao_recente(self):
        c, _ = self.entrar()
        SessaoUsuario.objects.update(confirmada_em=None)
        r = c.post("/api/usuarios/", {}, format="json")
        self.assertStatus(r, 403)
        self.assertEqual(r.data["code"], "confirmacao_senha_necessaria")

    @override_settings(MFA_EMAIL=True)
    def test_gestao_de_acessos_pede_so_a_senha_sem_codigo(self):
        with override_settings(MFA_EMAIL=False):
            c, _ = self.entrar()
        SessaoUsuario.objects.update(confirmada_em=None, senha_confirmada_em=None)
        r = c.post("/api/auth/confirmar/", {"password": f.SENHA, "escopo": "acessos"}, format="json")
        self.assertStatus(r, 200)
        self.assertNotIn("desafio", r.data)
        self.assertNotEqual(c.post("/api/usuarios/", {}, format="json").status_code, 403)
        r = c.post("/api/auth/seguranca/", {"operacao": "encerrar_outras"}, format="json")
        self.assertStatus(r, 403)
        self.assertEqual(r.data["code"], "confirmacao_necessaria")

    @override_settings(MFA_EMAIL=True)
    def test_codigo_de_confirmacao_nao_pode_ser_usado_para_login(self):
        with override_settings(MFA_EMAIL=False):
            c, _ = self.entrar()
        r = c.post("/api/auth/confirmar/", {"password": f.SENHA}, format="json")
        codigo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        self.assertStatus(c.post("/api/auth/login/codigo/", {"desafio": r.data["desafio"], "codigo": codigo}, format="json"), 401)
        self.assertStatus(c.post("/api/auth/confirmar/", {"desafio": r.data["desafio"], "codigo": codigo}, format="json"), 200)

    def test_refresh_reutilizado_revoga_tambem_tokens_novos(self):
        c, r = self.entrar()
        antigo = r.cookies["paroquia_refresh"].value
        c.post("/api/auth/refresh/", {}, format="json")
        SessaoUsuario.objects.update(renovada_em=timezone.now() - timedelta(seconds=6))
        c.cookies["paroquia_refresh"] = antigo
        self.assertStatus(c.post("/api/auth/refresh/", {}, format="json"), 401)
        self.assertStatus(c.get("/api/auth/me/"), 401)

    def test_falhas_de_conta_acumulam_entre_ips_sem_identificador_em_claro(self):
        from rest_framework.exceptions import Throttled
        from rest_framework.test import APIRequestFactory

        from administrativo.protecao_login import chaves_login, conferir_limites, registrar_falha
        fabrica = APIRequestFactory()
        for i in range(5):
            chaves = chaves_login(fabrica.post("/", REMOTE_ADDR=f"192.0.2.{i}"), "pessoa@example.test")
            registrar_falha(chaves)
        chaves = chaves_login(fabrica.post("/", REMOTE_ADDR="192.0.2.200"), "PESSOA@example.test")
        with self.assertRaises(Throttled):
            conferir_limites(chaves)
        self.assertTrue(all(len(limite.chave) == 40 for limite in LimiteAutenticacao.objects.all()))

    @override_settings(MFA_EMAIL=True)
    def test_erro_nao_prorroga_validade_do_codigo(self):
        inicio = mfa._agora()
        with mock.patch("administrativo.mfa._agora", return_value=inicio):
            d = mfa.iniciar(self.padre)["desafio"]
        dados = cache.get(mfa._chave(d))
        certo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        errado = "000000" if certo != "000000" else "111111"
        with mock.patch("administrativo.mfa._agora", return_value=inicio + 599):
            with self.assertRaises(AuthenticationFailed):
                mfa.verificar(d, errado)
        self.assertEqual(cache.get(mfa._chave(d))["expira_em"], dados["expira_em"])
        with mock.patch("administrativo.mfa._agora", return_value=inicio + 601):
            with self.assertRaises(AuthenticationFailed):
                mfa.verificar(d, certo)
