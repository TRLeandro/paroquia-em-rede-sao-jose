"""#S1-BE-02 — Autenticação JWT, Custom User Model e Gestão de Perfis RBAC.

Contrato:
  POST  /api/auth/login/                 {email, password} -> {access, refresh, user{id, nome, email, perfil, pastoral_id}}
  POST  /api/auth/refresh/               {refresh} -> {access}
  POST  /api/auth/recuperar-senha/       {email} -> {detail}
  PATCH /api/usuarios/{id}/alterar-perfil/  {perfil, pastoral_id} -> {id, nome, perfil, pastoral_id}
Critérios de aceite:
  - Login inválido retorna 401 com mensagem descritiva.
  - Tentativa de Coordenador promover outro usuário retorna 403.
  - Apenas o Pároco ou Admin consegue promover/rebaixar coordenadores.
"""

from django.core import mail

from .. import fabricas as f
from ..base import BaseAPITest, conflito, issue


@issue("s1-be-02", "api")
class LoginTest(BaseAPITest):
    def login(self, email, senha):
        return self.cliente().post("/api/auth/login/", {"email": email, "password": senha}, format="json")

    def test_login_devolve_tokens_e_usuario(self):
        r = self.login("coord@paroquia.org", f.SENHA)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "access", "refresh", "user")
        self.assertCampos(r.data["user"], "id", "nome", "email", "perfil", "pastoral_id")
        self.assertEqual(r.data["user"]["perfil"], f.COORDENADOR)
        self.assertEqual(r.data["user"]["pastoral_id"], self.cor.pk)

    def test_login_do_padre_sem_pastoral(self):
        r = self.login("padre@paroquia.org", f.SENHA)
        self.assertEqual(r.data["user"]["perfil"], f.PADRE)
        self.assertIsNone(r.data["user"]["pastoral_id"])

    def test_login_invalido_401_com_mensagem(self):
        """Critério: login inválido retorna 401 com mensagem descritiva."""
        for email, senha in (("coord@paroquia.org", "errada"), ("ninguem@paroquia.org", f.SENHA)):
            r = self.login(email, senha)
            self.assertStatus(r, 401)
            self.assertTrue(r.data.get("detail"), "401 sem mensagem descritiva em 'detail'")

    def test_login_sem_campos(self):
        self.assertStatus(self.cliente().post("/api/auth/login/", {}, format="json"), 400)

    def test_access_token_autentica(self):
        token = self.login("padre@paroquia.org", f.SENHA).data["access"]
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        r = c.patch(f"/api/usuarios/{self.coord.pk}/alterar-perfil/",
                    {"perfil": f.COORDENADOR, "pastoral_id": self.cor.pk}, format="json")
        self.assertStatus(r, 200)

    def test_token_invalido_no_header(self):
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION="Bearer lixo")
        r = c.patch(f"/api/usuarios/{self.coord.pk}/alterar-perfil/", {"perfil": f.COORDENADOR}, format="json")
        self.assertNaoAutenticado(r)


@issue("s1-be-02", "api")
class RefreshTest(BaseAPITest):
    def test_refresh_gera_novo_access(self):
        tokens = self.cliente().post("/api/auth/login/", {"email": "coord@paroquia.org", "password": f.SENHA},
                                     format="json").data
        r = self.cliente().post("/api/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
        self.assertStatus(r, 200)
        self.assertIn("access", r.data)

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

    def test_email_desconhecido_mesma_resposta_sem_envio(self):
        """'Instruções enviadas por e-mail se cadastrado': não revela se o e-mail existe."""
        ok = self.cliente().post("/api/auth/recuperar-senha/", {"email": "coord@paroquia.org"}, format="json")
        mail.outbox.clear()
        r = self.cliente().post("/api/auth/recuperar-senha/", {"email": "ninguem@paroquia.org"}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data, ok.data)
        self.assertEqual(len(mail.outbox), 0)


@issue("s1-be-02", "api")
class AlterarPerfilTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.maria = f.usuario("maria@paroquia.org", f.COORDENADOR, pastoral=self.aco, nome="Maria Silva")
        self.url = f"/api/usuarios/{self.maria.pk}/alterar-perfil/"
        self.dados = {"perfil": f.COORDENADOR, "pastoral_id": self.cor.pk}

    def test_padre_promove(self):
        r = self.cliente(self.padre).patch(self.url, self.dados, format="json")
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "id", "nome", "perfil", "pastoral_id")
        self.assertEqual((r.data["perfil"], r.data["pastoral_id"]), (f.COORDENADOR, self.cor.pk))
        self.maria.refresh_from_db()
        self.assertEqual(self.maria.pastoral_id, self.cor.pk)

    @issue("uc2.1-rn-13")
    @conflito("S1-BE-02 diz 'Apenas o Pároco ou Admin promove'; UC2.1-RN-13 diz 'Apenas o Pároco'.")
    def test_admin_promove(self):
        r = self.cliente(self.admin).patch(self.url, self.dados, format="json")
        self.assertStatus(r, 200)

    def test_coordenador_promover_outro_403(self):
        """Critério: tentativa de Coordenador promover outro usuário retorna 403."""
        self.assertProibido(self.cliente(self.coord).patch(self.url, self.dados, format="json"))

    def test_coordenador_nao_altera_o_proprio_perfil(self):
        """Checklist: bloqueio para que o coordenador não altere o próprio perfil."""
        url = f"/api/usuarios/{self.coord.pk}/alterar-perfil/"
        self.assertProibido(self.cliente(self.coord).patch(url, {"perfil": f.PADRE}, format="json"))
        self.coord.refresh_from_db()
        self.assertEqual(self.coord.perfil, f.COORDENADOR)

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().patch(self.url, self.dados, format="json"))

    def test_perfil_invalido(self):
        r = self.cliente(self.padre).patch(self.url, {"perfil": "SUPERUSUARIO"}, format="json")
        self.assertStatus(r, 400)

    def test_usuario_inexistente(self):
        r = self.cliente(self.padre).patch("/api/usuarios/999999/alterar-perfil/", self.dados, format="json")
        self.assertStatus(r, 404)
