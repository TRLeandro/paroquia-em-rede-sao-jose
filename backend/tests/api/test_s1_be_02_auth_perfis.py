"""#S1-BE-02 — Autenticação JWT, Custom User Model e Gestão de Perfis RBAC.

Modelo de dados: docs/diagramas/administrativo.plantuml (Pessoa 1 -- 0..1 Usuario, perfis: Set<Perfil>).

Contrato:
  POST  /api/auth/login/                   {email, password} -> {access, refresh, user} (user no formato do /me/)
  GET   /api/auth/me/                      Bearer access -> {id, nome_completo, email, perfis, pastoral_id, pastoral_nome}
  POST  /api/auth/refresh/                 {refresh} -> {access}
  POST  /api/auth/recuperar-senha/         {email} -> {detail}
  POST  /api/auth/definir-senha/           {uid, token, password} -> {detail}
  GET   /api/pessoas/                      (Pároco/Admin) -> [{id, nome_completo, ativo, usuario}] (usuario no formato do /me/ ou null)
  PATCH /api/pessoas/{id}/alterar-perfil/  {acao: PROMOVER|REBAIXAR, pastoral_id?, email?} -> {id, nome_completo, perfis, pastoral_id}
Critérios de aceite:
  - Login inválido retorna 401 com mensagem descritiva.
  - Tentativa de Coordenador promover outro usuário retorna 403.
  - Apenas o Pároco ou Admin consegue promover/rebaixar coordenadores.
  - Promover um Administrador a Coordenador retorna 400.
  - GET /api/pessoas/ responde para Pároco e Admin; Coordenador recebe 403.
Regras combinadas com a equipe:
  - Membro não tem login: rebaixar retira COORDENADOR e apaga o Usuario se ele ficar sem perfil.
  - Promover quem não tem login cria o Usuario e envia por e-mail o link para criar a senha.
  - Uma pessoa coordena no máximo uma pastoral; uma pastoral pode ter mais de um coordenador.
  - Menor de idade pode ser promovido.
  - O Administrador não participa das pastorais: não pode ser promovido a Coordenador.
  - O Pároco não pode ser promovido a Coordenador.
  - /api/pessoas/ lista Membros e quem tem login; o Responsável legal vem no detalhe do membro.
"""

import re
from datetime import date, timedelta

from django.core import mail
from django.db import transaction
from django.test import TestCase
from rest_framework_simplejwt.tokens import AccessToken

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
        self.assertCampos(r.data, "access", "refresh", "user")
        self.assertCampos(r.data["user"], "id", "nome_completo", "email", "perfis", "pastoral_id", "pastoral_nome")
        self.assertEqual(r.data["user"]["perfis"], [f.COORDENADOR])
        self.assertEqual(r.data["user"]["pastoral_id"], self.cor.pk)
        self.assertEqual(r.data["user"]["pastoral_nome"], "Coroinhas")

    def test_login_do_padre_sem_pastoral(self):
        r = self.login("padre@paroquia.org", f.SENHA)
        self.assertEqual(r.data["user"]["perfis"], [f.PADRE])
        self.assertEqual(r.data["user"]["nome_completo"], "Pe. Geraldo")
        self.assertIsNone(r.data["user"]["pastoral_id"])
        self.assertIsNone(r.data["user"]["pastoral_nome"])

    def test_login_invalido_401_com_mensagem(self):
        """Critério: login inválido retorna 401 com mensagem descritiva."""
        for email, senha in (("coord@paroquia.org", "errada"), ("ninguem@paroquia.org", f.SENHA)):
            r = self.login(email, senha)
            self.assertStatus(r, 401)
            self.assertTrue(r.data.get("detail"), "401 sem mensagem descritiva em 'detail'")

    def test_pessoa_inativa_nao_faz_login(self):
        self.coord.pessoa.ativo = False
        self.coord.pessoa.save()
        self.assertStatus(self.login("coord@paroquia.org", f.SENHA), 401)

    def test_login_sem_campos(self):
        self.assertStatus(self.cliente().post("/api/auth/login/", {}, format="json"), 400)

    def test_access_token_autentica(self):
        token = self.login("padre@paroquia.org", f.SENHA).data["access"]
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        r = c.patch(f"/api/pessoas/{self.coord_aco.pessoa_id}/alterar-perfil/", {"acao": "REBAIXAR"}, format="json")
        self.assertStatus(r, 200)

    def test_token_invalido_no_header(self):
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION="Bearer lixo")
        r = c.patch(f"/api/pessoas/{self.coord.pessoa_id}/alterar-perfil/", {"acao": "REBAIXAR"}, format="json")
        self.assertNaoAutenticado(r)


@issue("s1-be-02", "api")
class UsuarioLogadoTest(BaseAPITest):
    def autenticado(self, email="coord@paroquia.org"):
        cliente = self.cliente()
        tokens = cliente.post("/api/auth/login/", {"email": email, "password": f.SENHA}, format="json").data
        cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        return cliente, tokens

    def test_identidade_dos_tres_perfis(self):
        for usuario in (self.padre, self.admin, self.coord):
            with self.subTest(email=usuario.email):
                cliente, _ = self.autenticado(usuario.email)
                resposta = cliente.get("/api/auth/me/")
                self.assertStatus(resposta, 200)
                self.assertEqual(resposta.data, {
                    "id": usuario.pk,
                    "nome_completo": usuario.pessoa.nome_completo,
                    "email": usuario.email,
                    "perfis": usuario.perfis,
                    "pastoral_id": usuario.pastoral_id,
                    "pastoral_nome": usuario.pastoral.nome if usuario.pastoral else None,
                    "precisa_aceitar_lgpd": f.ADMIN not in usuario.perfis,
                })

    def test_consulta_perfis_atuais_em_vez_das_claims_do_token(self):
        cliente, _ = self.autenticado("padre@paroquia.org")
        self.padre.refresh_from_db()
        self.padre.perfis = [f.PADRE, f.COORDENADOR]
        self.padre.pastoral = self.aco
        self.padre.save()
        resposta = cliente.get("/api/auth/me/")
        self.assertStatus(resposta, 200)
        self.assertEqual(resposta.data["perfis"], [f.PADRE, f.COORDENADOR])
        self.assertEqual((resposta.data["pastoral_id"], resposta.data["pastoral_nome"]), (self.aco.pk, "Acólitos"))

    def test_novo_access_do_refresh_restaura_identidade(self):
        cliente, tokens = self.autenticado()
        resposta = cliente.post("/api/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
        self.assertStatus(resposta, 200)
        cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {resposta.data['access']}")
        self.assertEqual(cliente.get("/api/auth/me/").data["id"], self.coord.pk)

    def test_exige_access_valido(self):
        self.assertNaoAutenticado(self.cliente().get("/api/auth/me/"))
        expirado = AccessToken.for_user(self.coord)
        expirado.set_exp(lifetime=timedelta(seconds=-1))
        cliente = self.cliente()
        for token in ("invalido", str(expirado)):
            cliente.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
            self.assertNaoAutenticado(cliente.get("/api/auth/me/"))

    def test_pessoa_desativada_perde_acesso_com_token_anterior(self):
        cliente, _ = self.autenticado()
        self.coord.pessoa.ativo = False
        self.coord.pessoa.save()
        self.assertNaoAutenticado(cliente.get("/api/auth/me/"))

    def test_conta_removida_perde_acesso_com_token_anterior(self):
        cliente, _ = self.autenticado()
        self.coord.delete()
        self.assertNaoAutenticado(cliente.get("/api/auth/me/"))


@issue("s1-be-02", "api")
class PessoasTest(BaseAPITest):
    URL = "/api/pessoas/"

    def setUp(self):
        super().setUp()
        self.resp = f.responsavel("Ana Souza")
        self.joao = f.menor("João Pereira", self.cor, resp=self.resp)
        self.inativo = f.membro("Pedro Santos", self.aco, ativo=False)

    def listar(self, autor):
        return self.cliente(autor).get(self.URL)

    def por_id(self, resposta):
        return {p["id"]: p for p in resposta.data}

    def test_padre_e_admin_listam(self):
        for autor in (self.padre, self.admin):
            with self.subTest(autor=autor.email):
                self.assertStatus(self.listar(autor), 200)

    def test_coordenador_403(self):
        """Critério: Coordenador recebe 403."""
        self.assertProibido(self.listar(self.coord))

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get(self.URL))

    def test_formato_do_item(self):
        pessoas = self.por_id(self.listar(self.padre))
        self.assertEqual(pessoas[self.joao.pk], {
            "id": self.joao.pk, "nome_completo": "João Pereira", "ativo": True, "usuario": None,
        })
        self.assertEqual(pessoas[self.coord.pessoa_id]["usuario"], {
            "id": self.coord.pk,
            "nome_completo": self.coord.pessoa.nome_completo,
            "email": "coord@paroquia.org",
            "perfis": [f.COORDENADOR],
            "pastoral_id": self.cor.pk,
            "pastoral_nome": "Coroinhas",
            "precisa_aceitar_lgpd": True,
        })

    def test_lista_membros_e_quem_tem_login(self):
        ids = set(self.por_id(self.listar(self.padre)))
        logins = {u.pessoa_id for u in (self.padre, self.admin, self.coord, self.coord_aco)}
        self.assertEqual(ids, logins | {self.joao.pk, self.inativo.pk})

    def test_responsavel_sem_login_nao_aparece(self):
        self.assertNotIn(self.resp.pk, self.por_id(self.listar(self.padre)))

    def test_membro_inativo_aparece_como_inativo(self):
        self.assertFalse(self.por_id(self.listar(self.padre))[self.inativo.pk]["ativo"])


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


@issue("s1-be-02", "api")
class AlterarPerfilTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.maria = f.pessoa("Maria Silva")
        self.url = self.url_de(self.maria.pk)

    @staticmethod
    def url_de(pessoa_id):
        return f"/api/pessoas/{pessoa_id}/alterar-perfil/"

    def promover(self, pessoa_id, autor=None, **dados):
        corpo = {"acao": "PROMOVER", "pastoral_id": self.cor.pk, **dados}
        return self.cliente(autor or self.padre).patch(self.url_de(pessoa_id), corpo, format="json")

    def rebaixar(self, pessoa_id, autor=None):
        return self.cliente(autor or self.padre).patch(self.url_de(pessoa_id), {"acao": "REBAIXAR"}, format="json")

    # ------------------------------------------------------------ promover (UC 2.1)
    def test_promover_pessoa_sem_login_cria_usuario_e_envia_link(self):
        r = self.promover(self.maria.pk, email="maria@paroquia.org")
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "id", "nome_completo", "perfis", "pastoral_id")
        self.assertEqual((r.data["perfis"], r.data["pastoral_id"]), ([f.COORDENADOR], self.cor.pk))
        usuario = f.M("Usuario").objects.get(pessoa=self.maria)
        self.assertFalse(usuario.has_usable_password(), "a senha é criada pela própria pessoa pelo link")
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["maria@paroquia.org"])
        link_do_email(mail.outbox[0])

    def test_promover_sem_email_400(self):
        self.assertStatus(self.promover(self.maria.pk), 400)
        self.assertFalse(f.M("Usuario").objects.filter(pessoa=self.maria).exists())

    def test_promover_com_email_em_uso_400(self):
        self.assertStatus(self.promover(self.maria.pk, email="coord@paroquia.org"), 400)

    def test_promover_sem_pastoral_400(self):
        self.assertStatus(self.promover(self.maria.pk, email="maria@paroquia.org", pastoral_id=None), 400)

    def test_pastoral_pode_ter_mais_de_um_coordenador(self):
        self.assertStatus(self.promover(self.maria.pk, email="maria@paroquia.org"), 200)
        self.coord.refresh_from_db()
        self.assertEqual((self.coord.perfis, self.coord.pastoral_id), ([f.COORDENADOR], self.cor.pk))

    def test_pessoa_coordena_no_maximo_uma_pastoral(self):
        self.assertStatus(self.promover(self.coord_aco.pessoa_id), 400)
        self.coord_aco.refresh_from_db()
        self.assertEqual(self.coord_aco.pastoral_id, self.aco.pk)

    def test_menor_de_idade_pode_ser_promovido(self):
        hoje = date.today()
        jovem = f.pessoa("Jovem", nascimento=date(hoje.year - 16, 1, 1))
        self.assertStatus(self.promover(jovem.pk, email="jovem@paroquia.org"), 200)

    def test_pessoa_inativa_nao_e_promovida(self):
        inativa = f.pessoa("Inativa", ativo=False)
        self.assertStatus(self.promover(inativa.pk, email="inativa@paroquia.org"), 400)

    def test_promover_quem_ja_tem_login_mantem_os_outros_perfis(self):
        vigario = f.usuario("vigario@paroquia.org", f.PADRE)
        r = self.promover(vigario.pessoa_id)
        self.assertStatus(r, 200)
        vigario.refresh_from_db()
        self.assertEqual(sorted(vigario.perfis), sorted([f.PADRE, f.COORDENADOR]))
        self.assertEqual(len(mail.outbox), 0, "quem já tem login não recebe link de senha")

    @issue("uc2.1-rn-13")
    def test_promover_administrador_400(self):
        """Critério: promover um Administrador a Coordenador retorna 400."""
        self.assertStatus(self.promover(self.admin.pessoa_id), 400)
        self.admin.refresh_from_db()
        self.assertEqual((self.admin.perfis, self.admin.pastoral_id), ([f.ADMIN], None))

    def test_promover_paroco_400(self):
        """Critério: o Pároco não pode ser promovido a Coordenador (retorna 400)."""
        perfis = list(self.padre.perfis)
        self.assertStatus(self.promover(self.padre.pessoa_id, autor=self.admin), 400)
        self.padre.refresh_from_db()
        self.assertEqual((self.padre.perfis, self.padre.pastoral_id), (perfis, None))

    # ------------------------------------------------------------ rebaixar (UC 2.2)
    def test_rebaixar_apaga_o_login_e_mantem_a_pessoa(self):
        r = self.rebaixar(self.coord_aco.pessoa_id)
        self.assertStatus(r, 200)
        self.assertEqual((r.data["perfis"], r.data["pastoral_id"]), ([], None))
        self.assertFalse(f.M("Usuario").objects.filter(pk=self.coord_aco.pk).exists())
        pessoa = f.M("Pessoa").objects.get(pk=self.coord_aco.pessoa_id)
        self.assertTrue(pessoa.ativo, "rebaixar não desativa a pessoa (UC 2.2)")

    def test_rebaixado_nao_consegue_mais_logar(self):
        self.rebaixar(self.coord_aco.pessoa_id)
        r = self.cliente().post("/api/auth/login/", {"email": "coordaco@paroquia.org", "password": f.SENHA},
                                format="json")
        self.assertStatus(r, 401)

    def test_rebaixar_quem_tem_outro_perfil_mantem_o_login(self):
        duplo = f.usuario("duplo@paroquia.org", [f.PADRE, f.COORDENADOR], pastoral=self.aco)
        r = self.rebaixar(duplo.pessoa_id)
        self.assertStatus(r, 200)
        duplo.refresh_from_db()
        self.assertEqual((duplo.perfis, duplo.pastoral_id), ([f.PADRE], None))

    def test_rebaixar_quem_nao_e_coordenador_400(self):
        self.assertStatus(self.rebaixar(self.maria.pk), 400)

    # ------------------------------------------------------------ permissões
    @issue("uc2.1-rn-13")
    def test_admin_promove(self):
        self.assertStatus(self.promover(self.maria.pk, autor=self.admin, email="maria@paroquia.org"), 200)

    def test_coordenador_promover_outro_403(self):
        """Critério: tentativa de Coordenador promover outro usuário retorna 403."""
        self.assertProibido(self.promover(self.maria.pk, autor=self.coord, email="maria@paroquia.org"))

    def test_coordenador_nao_altera_o_proprio_perfil(self):
        """Checklist: bloqueio para que o coordenador não altere o próprio perfil."""
        self.assertProibido(self.rebaixar(self.coord.pessoa_id, autor=self.coord))
        self.coord.refresh_from_db()
        self.assertEqual(self.coord.perfis, [f.COORDENADOR])

    def test_padre_nao_altera_o_proprio_perfil(self):
        self.assertProibido(self.promover(self.padre.pessoa_id))

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().patch(self.url, {"acao": "REBAIXAR"}, format="json"))

    def test_acao_invalida(self):
        r = self.cliente(self.padre).patch(self.url, {"acao": "SUPERUSUARIO"}, format="json")
        self.assertStatus(r, 400)

    def test_pessoa_inexistente(self):
        self.assertStatus(self.rebaixar(999999), 404)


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
