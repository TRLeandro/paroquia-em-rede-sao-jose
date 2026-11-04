"""Varredura de segurança: segundo fator, rotas sem login, acesso entre pastorais e links adulterados."""
import re

from django.core import mail
from django.test import override_settings
from django.urls import get_resolver

from administrativo.services.magic_link import gerar_token_lgpd
from tests import fabricas as f
from tests.base import BaseAPITest, issue

ROTAS_PUBLICAS = ("health/", "auth/login/", "auth/login/codigo/", "auth/refresh/", "auth/logout/",
                  "auth/recuperar-senha/", "auth/definir-senha/", "publico/")


def rotas_da_api():
    """Todas as rotas em /api/, com parâmetros trocados por valores de exemplo."""
    for padrao in get_resolver().url_patterns:
        if str(padrao.pattern) != "api/":
            continue
        for sub in padrao.url_patterns:
            rota = str(sub.pattern).lstrip("^").rstrip("$")
            rota = re.sub(r"<int:\w+>|\(\?P<\w+>\[\^/\.\]\+\)|\(\?P<\w+>\\d\+\)", "1", rota)
            rota = re.sub(r"<(str:)?\w+>", "x", rota)
            if "(" not in rota and "\\" not in rota:
                yield rota


@issue("api")
@override_settings(MFA_EMAIL=True)
class SegundoFatorTest(BaseAPITest):
    def login(self, senha=f.SENHA):
        return self.cliente().post("/api/auth/login/", {"email": "padre@paroquia.org", "password": senha}, format="json")

    def codigo_do_email(self):
        return re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)

    def test_senha_certa_nao_entrega_token_sem_codigo(self):
        r = self.login()
        self.assertStatus(r, 200)
        self.assertTrue(r.data["mfa_required"])
        self.assertNotIn("access", r.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertNotIn("padre@", r.data["email"])

    def test_codigo_correto_entrega_tokens(self):
        desafio = self.login().data["desafio"]
        r = self.cliente().post("/api/auth/login/codigo/", {"desafio": desafio, "codigo": self.codigo_do_email()}, format="json")
        self.assertStatus(r, 200)
        self.assertIn("access", r.data)
        # O desafio é de uso único.
        r = self.cliente().post("/api/auth/login/codigo/", {"desafio": desafio, "codigo": self.codigo_do_email()}, format="json")
        self.assertStatus(r, 401, 403)

    def test_senha_errada_nao_envia_codigo(self):
        self.assertStatus(self.login("errada"), 401)
        self.assertEqual(mail.outbox, [])

    def test_bloqueia_apos_5_codigos_errados(self):
        desafio = self.login().data["desafio"]
        certo = self.codigo_do_email()
        errado = "000000" if certo != "000000" else "111111"
        for _ in range(5):
            self.cliente().post("/api/auth/login/codigo/", {"desafio": desafio, "codigo": errado}, format="json")
        r = self.cliente().post("/api/auth/login/codigo/", {"desafio": desafio, "codigo": certo}, format="json")
        self.assertStatus(r, 401, 403, 429)
        self.assertNotIn("access", r.data or {})


@issue("api")
class RotasProtegidasTest(BaseAPITest):
    def test_nenhuma_rota_privada_responde_sem_login(self):
        c = self.cliente()
        verificadas = 0
        for rota in rotas_da_api():
            if rota.startswith(ROTAS_PUBLICAS) or rota in ("schema/", "docs/"):
                continue
            for metodo in ("get", "post", "patch", "put", "delete"):
                r = getattr(c, metodo)(f"/api/{rota}", {}, format="json")
                self.assertIn(r.status_code, (401, 403, 404, 405), f"{metodo.upper()} /api/{rota} -> {r.status_code}")
            verificadas += 1
        self.assertGreater(verificadas, 20)

    def test_token_adulterado_e_recusado(self):
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION="Bearer eyJhbGciOiJub25lIn0.eyJ1c2VyX2lkIjoxfQ.")
        self.assertStatus(c.get("/api/membros/"), 401)


@issue("api")
class IsolamentoEntrePastoraisTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.m = f.membro("Lucas Lima", self.cor)

    def test_coordenador_de_outra_pastoral_nao_ve_nem_altera(self):
        c = self.cliente(self.coord_aco)
        self.assertIn(c.get(f"/api/membros/{self.m.pk}/").status_code, (403, 404))
        self.assertIn(c.put(f"/api/membros/{self.m.pk}/", {"nome": "X"}, format="json").status_code, (400, 403, 404))
        self.assertIn(c.post(f"/api/membros/{self.m.pk}/enviar-aviso/", {"mensagem": "oi"}, format="json").status_code, (403, 404))
        ids = [x["id"] for x in c.get("/api/membros/").data["results"]]
        self.assertNotIn(self.m.pk, ids)

    def test_coordenador_nao_desativa_nem_revoga(self):
        c = self.cliente(self.coord)
        self.assertStatus(c.patch(f"/api/membros/{self.m.pk}/desativar/"), 403)
        self.assertStatus(c.post(f"/api/membros/{self.m.pk}/revogar-consentimento/", {"confirmacao": "Lucas Lima"}, format="json"), 403)
        self.assertStatus(c.get("/api/pessoas/"), 403)


@issue("api")
class LinksPublicosTest(BaseAPITest):
    def test_link_adulterado_ou_de_outra_finalidade_nao_abre(self):
        m = f.membro("Lucas Lima", self.cor)
        token = gerar_token_lgpd(m)
        c = self.cliente()
        self.assertStatus(c.get(f"/api/publico/lgpd/{token[:-2]}xx/"), 404)
        self.assertStatus(c.get(f"/api/publico/ciencia/{token}/"), 404)
        self.assertStatus(c.get(f"/api/publico/disponibilidade/{token}/"), 404)

    def test_link_publico_nao_expoe_dados_pessoais(self):
        m = f.membro("Lucas Lima", self.cor, telefone="+5563988887777")
        corpo = str(self.cliente().get(f"/api/publico/lgpd/{gerar_token_lgpd(m)}/").data)
        self.assertNotIn("88887777", corpo)
        self.assertNotIn("2000-01-01", corpo)


@issue("api")
class TokensTest(BaseAPITest):
    def tokens(self):
        r = self.cliente().post("/api/auth/login/", {"email": "padre@paroquia.org", "password": f.SENHA}, format="json")
        return r.data["access"], r.data["refresh"]

    def test_refresh_rotativo_cancela_o_anterior(self):
        _, refresh = self.tokens()
        r = self.cliente().post("/api/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertStatus(r, 200)
        self.assertIn("refresh", r.data)
        self.assertNotEqual(r.data["refresh"], refresh)
        self.assertStatus(self.cliente().post("/api/auth/refresh/", {"refresh": refresh}, format="json"), 401)

    def test_sair_cancela_o_refresh_no_servidor(self):
        _, refresh = self.tokens()
        self.assertStatus(self.cliente().post("/api/auth/logout/", {"refresh": refresh}, format="json"), 200)
        self.assertStatus(self.cliente().post("/api/auth/refresh/", {"refresh": refresh}, format="json"), 401)

    def test_refresh_dura_12_horas(self):
        from django.conf import settings
        self.assertEqual(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds(), 12 * 3600)


@issue("api")
class HealthcheckInternoTest(BaseAPITest):
    def test_health_aceita_host_interno_do_container(self):
        """O healthcheck do Docker chama 127.0.0.1:8000 mesmo com DJANGO_ALLOWED_HOSTS só com o domínio."""
        self.assertStatus(self.cliente().get("/api/health/", HTTP_HOST="127.0.0.1:8000"), 200)
