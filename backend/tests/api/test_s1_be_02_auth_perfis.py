"""Autenticação JWT e recuperação; autorização granular coberta em test_acessos."""

import re

from django.core import mail
from django.db import transaction
from django.test import TestCase

from .. import fabricas as f
from ..base import BaseAPITest, issue
from ..interfaces import carregar


def link_do_email(mensagem):
    """(uid, token) do link /definir-senha?uid=...&token=... do e-mail."""
    achado = re.search(r"definir-senha\?uid=([\w-]+)&token=([\w-]+)", mensagem.body)
    assert achado, f"link de definir senha não encontrado no e-mail: {mensagem.body!r}"
    return achado.group(1), achado.group(2)


@issue("s1-be-02", "api")
class LoginTest(BaseAPITest):
    def login(self, email, senha):
        return self.cliente().post("/api/auth/login/", {"email": email, "password": senha}, format="json")

    def test_login_devolve_tokens_e_usuario(self):
        r = self.login("coord@paroquia.org", f.SENHA)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "user")
        self.assertNotIn("access", r.data)
        self.assertNotIn("refresh", r.data)
        self.assertTrue(r.cookies["paroquia_access"]["httponly"])
        self.assertTrue(r.cookies["paroquia_refresh"]["httponly"])
        self.assertCampos(r.data["user"], "id", "pessoa_id", "nome_completo", "email", "raiz", "conta_ativa", "permissoes")
        self.assertFalse(r.data["user"]["raiz"])

    def test_login_do_padre_sem_pastoral(self):
        r = self.login("padre@paroquia.org", f.SENHA)
        self.assertFalse(r.data["user"]["raiz"])
        self.assertEqual(r.data["user"]["nome_completo"], "Pe. Geraldo")

    def test_login_invalido_401_com_mensagem(self):
        """Critério: login inválido retorna 401 com mensagem descritiva."""
        for email, senha in (("coord@paroquia.org", "errada"), ("ninguem@paroquia.org", f.SENHA)):
            r = self.login(email, senha)
            self.assertStatus(r, 401)
            self.assertTrue(r.data.get("detail"), "401 sem mensagem descritiva em 'detail'")

    def test_pessoa_inativa_nao_faz_login(self):
        self.coord.conta_ativa = False
        self.coord.save()
        self.assertStatus(self.login("coord@paroquia.org", f.SENHA), 401)

    def test_login_sem_campos(self):
        self.assertStatus(self.cliente().post("/api/auth/login/", {}, format="json"), 400)

    def test_access_token_autentica(self):
        token = self.login("padre@paroquia.org", f.SENHA).cookies["paroquia_access"].value
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        r = c.get("/api/auth/me/")
        self.assertStatus(r, 200)

    def test_token_invalido_no_header(self):
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION="Bearer lixo")
        r = c.get("/api/auth/me/")
        self.assertNaoAutenticado(r)



@issue("s1-be-02", "api")
class RefreshTest(BaseAPITest):
    def test_refresh_gera_novo_access(self):
        c = self.cliente()
        c.post("/api/auth/login/", {"email": "coord@paroquia.org", "password": f.SENHA}, format="json")
        r = c.post("/api/auth/refresh/", {}, format="json")
        self.assertStatus(r, 200)
        self.assertIn("paroquia_access", r.cookies)
        self.assertNotIn("access", r.data)

    def test_refresh_invalido(self):
        self.assertStatus(self.cliente().post("/api/auth/refresh/", {"refresh": "lixo"}, format="json"), 401)


@issue("s1-be-02", "api")
class RecuperarSenhaTest(BaseAPITest):
    def test_email_cadastrado_recebe_instrucoes(self):
        r = self.cliente().post("/api/auth/recuperar-senha/", {"email": "coord@paroquia.org"}, format="json")
        self.assertStatus(r, 200)
        self.assertIn("detail", r.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["coord@paroquia.org"])
        link_do_email(mail.outbox[0])

    def test_email_desconhecido_mesma_resposta_sem_envio(self):
        """'Instruções enviadas por e-mail se cadastrado': não revela se o e-mail existe."""
        ok = self.cliente().post("/api/auth/recuperar-senha/", {"email": "coord@paroquia.org"}, format="json")
        mail.outbox.clear()
        r = self.cliente().post("/api/auth/recuperar-senha/", {"email": "ninguem@paroquia.org"}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data, ok.data)
        self.assertEqual(len(mail.outbox), 0)


@issue("s1-be-02", "api")
class DefinirSenhaTest(BaseAPITest):
    NOVA = "Outra-Senha-Forte-2026"

    def pedir_link(self):
        self.cliente().post("/api/auth/recuperar-senha/", {"email": "coord@paroquia.org"}, format="json")
        return link_do_email(mail.outbox[-1])

    def definir(self, uid, token, senha=NOVA):
        return self.cliente().post("/api/auth/definir-senha/", {"uid": uid, "token": token, "password": senha},
                                   format="json")

    def test_link_valido_troca_a_senha(self):
        uid, token = self.pedir_link()
        self.assertStatus(self.definir(uid, token), 200)
        r = self.cliente().post("/api/auth/login/", {"email": "coord@paroquia.org", "password": self.NOVA},
                                format="json")
        self.assertStatus(r, 200)

    def test_link_nao_pode_ser_reusado(self):
        uid, token = self.pedir_link()
        self.definir(uid, token)
        self.assertStatus(self.definir(uid, token, "Mais-Uma-Senha-2026"), 400)

    def test_link_invalido(self):
        self.assertStatus(self.definir("lixo", "lixo"), 400)

    def test_senha_fraca_recusada(self):
        uid, token = self.pedir_link()
        self.assertStatus(self.definir(uid, token, "123"), 400)



@issue("s1-be-02", "unit")
class VersaoTest(TestCase):
    """DefaultEntity.version: bloqueio de edição simultânea."""

    def test_cada_gravacao_aumenta_a_versao(self):
        p = f.pastoral("Coroinhas")
        self.assertEqual(p.version, 0)
        p.nome = "Coroinhas e Cerimoniários"
        p.save()
        p.refresh_from_db()
        self.assertEqual(p.version, 1)

    def test_segunda_gravacao_com_versao_antiga_e_recusada(self):
        p = f.pastoral("Coroinhas")
        a = f.M("Pastoral").objects.get(pk=p.pk)
        b = f.M("Pastoral").objects.get(pk=p.pk)
        a.nome = "Primeira"
        a.save()
        b.nome = "Segunda"
        with self.assertRaises(carregar("ConflitoDeVersao")), transaction.atomic():
            b.save()
        p.refresh_from_db()
        self.assertEqual(p.nome, "Primeira")
