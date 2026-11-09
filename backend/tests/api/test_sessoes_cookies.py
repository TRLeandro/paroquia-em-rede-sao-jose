"""Contrato de cookies, CSRF e revogação no servidor com JWT real."""
from datetime import timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from administrativo.models import NavegadorConfiavel, SessaoUsuario
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s1-be-02", "api")
@override_settings(MFA_EMAIL=False, AUTH_COOKIE_SECURE=False)
class SessoesCookiesTest(BaseAPITest):
    def entrar(self, c=None):
        c = c or self.cliente()
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        self.assertStatus(r, 200)
        return c, r

    def test_cookies_sao_httponly_host_only_e_resposta_nao_expoe_tokens(self):
        _, r = self.entrar()
        self.assertEqual(set(r.data), {"user"})
        for nome, path in (("paroquia_access", "/api/"), ("paroquia_refresh", "/api/auth/")):
            self.assertTrue(r.cookies[nome]["httponly"])
            self.assertEqual(r.cookies[nome]["samesite"], "Lax")
            self.assertEqual(r.cookies[nome]["path"], path)
            self.assertFalse(r.cookies[nome]["domain"])
        self.assertIn("no-store", r["Cache-Control"])

    @override_settings(AUTH_COOKIE_SECURE=True)
    def test_cookies_secure_em_producao(self):
        _, r = self.entrar()
        self.assertTrue(r.cookies["paroquia_access"]["secure"])
        self.assertTrue(r.cookies["paroquia_refresh"]["secure"])

    def test_logout_rejeita_access_e_refresh_copiados(self):
        c, r = self.entrar()
        access, refresh = r.cookies["paroquia_access"].value, r.cookies["paroquia_refresh"].value
        self.assertStatus(c.post("/api/auth/logout/", {}, format="json"), 200)
        outro = self.cliente()
        outro.cookies["paroquia_access"] = access
        self.assertStatus(outro.get("/api/auth/me/"), 401)
        outro.cookies["paroquia_refresh"] = refresh
        self.assertStatus(outro.post("/api/auth/refresh/", {}, format="json"), 401)

    def test_jwt_legado_sem_sessao_e_rejeitado(self):
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION="Bearer " + str(RefreshToken.for_user(self.padre).access_token))
        self.assertStatus(c.get("/api/auth/me/"), 401)

    def test_logout_nao_revoga_outro_navegador(self):
        c, _ = self.entrar()
        outro, _ = self.entrar()
        c.post("/api/auth/logout/", {}, format="json")
        self.assertStatus(outro.get("/api/auth/me/"), 200)

    def test_sessao_expirada_impede_access_ainda_nao_expirado(self):
        c, _ = self.entrar()
        SessaoUsuario.objects.update(expira_em=timezone.now() - timedelta(seconds=1))
        self.assertStatus(c.get("/api/auth/me/"), 401)

    def test_rotacao_concorrente_nao_sobrescreve_refresh_novo(self):
        c, r = self.entrar()
        antigo = r.cookies["paroquia_refresh"].value
        primeiro = c.post("/api/auth/refresh/", {}, format="json")
        novo = primeiro.cookies["paroquia_refresh"].value
        c.cookies["paroquia_refresh"] = antigo
        segundo = c.post("/api/auth/refresh/", {}, format="json")
        self.assertStatus(segundo, 200)
        self.assertNotIn("paroquia_refresh", segundo.cookies)
        c.cookies["paroquia_refresh"] = novo
        self.assertStatus(c.post("/api/auth/refresh/", {}, format="json"), 200)

    def test_trocar_senha_invalida_access_e_refresh(self):
        c, _ = self.entrar()
        self.padre.refresh_from_db()
        self.padre.set_password("Nova-Senha-Ficticia-2026")
        self.padre.save()
        self.assertStatus(c.get("/api/auth/me/"), 401)
        self.assertStatus(c.post("/api/auth/refresh/", {}, format="json"), 401)

    def test_csrf_exige_token_e_origem_confiavel_tambem_no_login(self):
        c = APIClient(enforce_csrf_checks=True)
        dados = {"email": self.padre.email, "password": f.SENHA}
        self.assertEqual(c.post("/api/auth/login/", dados).status_code, 403)
        token = c.get("/api/auth/csrf/").data["csrfToken"]
        self.assertEqual(c.post("/api/auth/login/", dados, HTTP_X_CSRFTOKEN=token,
                               HTTP_ORIGIN="https://invasor.example").status_code, 403)
        self.assertEqual(c.post("/api/auth/login/", dados, HTTP_X_CSRFTOKEN=token,
                               HTTP_ORIGIN="http://testserver").status_code, 200)
        self.assertEqual(c.post("/api/auth/logout/", {}).status_code, 403)
        self.assertEqual(c.post("/api/auth/logout/", {}, HTTP_X_CSRFTOKEN=token).status_code, 200)

    @override_settings(MFA_EMAIL=True, MFA_DISPOSITIVO_HORAS=24)
    def test_navegador_expira_revoga_e_nao_retorna_apos_reativar(self):
        import re

        from django.core import mail
        c = self.cliente()
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        codigo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        r = c.post("/api/auth/login/codigo/", {"desafio": r.data["desafio"], "codigo": codigo, "lembrar": True}, format="json")
        self.assertStatus(r, 200)
        segredo = r.cookies["paroquia_navegador"].value
        self.assertTrue(r.cookies["paroquia_navegador"]["httponly"])
        self.assertNotIn(segredo, NavegadorConfiavel.objects.get().segredo_hash)
        c.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(c.cookies["paroquia_navegador"].value, segredo)
        self.assertIn("user", c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json").data)
        self.padre.refresh_from_db()
        self.padre.conta_ativa = False
        self.padre.save()
        self.padre.conta_ativa = True
        self.padre.save()
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        self.assertTrue(r.data["mfa_required"])
        self.assertIsNotNone(NavegadorConfiavel.objects.get().revogado_em)

    @override_settings(MFA_EMAIL=True)
    def test_codigo_emitido_antes_da_troca_de_senha_nao_cria_sessao(self):
        import re

        from django.core import mail
        c = self.cliente()
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        codigo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        self.padre.refresh_from_db()
        self.padre.set_password("Nova-Senha-Ficticia-2026")
        self.padre.save()
        self.assertStatus(c.post("/api/auth/login/codigo/", {"desafio": r.data["desafio"], "codigo": codigo}, format="json"), 401, 403)

    def test_login_preserva_identificador_de_conta_legada_sem_tld(self):
        usuario = f.usuario("admin@admin", f.PADRE)
        r = self.cliente().post("/api/auth/login/", {"email": usuario.email, "password": f.SENHA}, format="json")
        self.assertStatus(r, 200)

    @override_settings(MFA_EMAIL=True, MFA_DISPOSITIVO_HORAS=24)
    def test_revogar_navegador_persiste_revogacao_sem_encerrar_sessao(self):
        from administrativo.autenticacao import hash_segredo, vinculo
        segredo = "segredo-ficticio-de-teste"
        NavegadorConfiavel.objects.create(usuario=self.padre, segredo_hash=hash_segredo(segredo),
            vinculo=vinculo(self.padre), expira_em=timezone.now() + timedelta(hours=24))
        c = self.cliente()
        c.cookies["paroquia_navegador"] = segredo
        self.assertStatus(c.post("/api/auth/dispositivo/revogar/", {}, format="json"), 200)
        self.assertIsNotNone(NavegadorConfiavel.objects.get().revogado_em)
        c.cookies["paroquia_navegador"] = segredo
        r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        self.assertTrue(r.data["mfa_required"])

    @override_settings(MFA_EMAIL=True, MFA_DISPOSITIVO_HORAS=168)
    def test_sete_dias_dispensa_so_codigo_sem_prorrogar_sessao_ou_reconhecimento(self):
        import re
        from unittest import mock

        from django.core import mail

        instante = timezone.now()
        c = self.cliente()
        with mock.patch("administrativo.sessoes.timezone.now", return_value=instante):
            r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
            self.assertEqual(r.data["lembrar_horas"], 168)
            codigo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
            r = c.post("/api/auth/login/codigo/", {"desafio": r.data["desafio"], "codigo": codigo,
                                                 "lembrar": True}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(int(r.cookies["paroquia_navegador"]["max-age"]), 7 * 24 * 3600)
        navegador = NavegadorConfiavel.objects.get()
        self.assertEqual(navegador.expira_em, instante + timedelta(days=7))
        self.assertEqual(SessaoUsuario.objects.get().expira_em, instante + timedelta(hours=12))
        c.post("/api/auth/logout/", {}, format="json")
        # Mesmo com cookie lembrado, senha continua obrigatória.
        self.assertStatus(c.post("/api/auth/login/", {"email": self.padre.email, "password": "incorreta"}, format="json"), 401)
        with mock.patch("administrativo.sessoes.timezone.now", return_value=instante + timedelta(days=6)):
            r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
            self.assertStatus(r, 200)
            self.assertIn("user", r.data)
            self.assertNotIn("paroquia_navegador", r.cookies)
            sessao = SessaoUsuario.objects.latest("pk")
            self.assertEqual(sessao.expira_em, instante + timedelta(days=6, hours=12))
        navegador.refresh_from_db()
        self.assertEqual(navegador.expira_em, instante + timedelta(days=7))
        with mock.patch("administrativo.sessoes.timezone.now", return_value=instante + timedelta(days=7)):
            r = c.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
            self.assertTrue(r.data["mfa_required"])
        outro = self.cliente()
        r = outro.post("/api/auth/login/", {"email": self.padre.email, "password": f.SENHA}, format="json")
        self.assertTrue(r.data["mfa_required"])
