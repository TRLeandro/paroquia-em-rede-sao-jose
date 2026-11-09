"""Varredura de segurança: segundo fator, rotas sem login, acesso entre pastorais e links adulterados."""
import re

from django.core import mail
from django.test import override_settings
from django.urls import get_resolver

from administrativo.services.magic_link import gerar_token_lgpd
from tests import fabricas as f
from tests.base import BaseAPITest, issue

ROTAS_PUBLICAS = ("health/", "auth/csrf/", "auth/dispositivo/revogar/", "auth/login/", "auth/login/codigo/",
                  "auth/refresh/", "auth/logout/",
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
        mensagem = next(m for m in reversed(mail.outbox) if m.subject == "Paróquia em Rede: código de acesso")
        return re.search(r"\b(\d{6})\b", mensagem.body).group(1)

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
        self.assertIn("paroquia_access", r.cookies)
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

    def confirmar(self, desafio, lembrar=False):
        return self.cliente().post(
            "/api/auth/login/codigo/",
            {"desafio": desafio, "codigo": self.codigo_do_email(), "lembrar": lembrar},
            format="json",
        )

    def login_dispositivo(self, dispositivo, email="padre@paroquia.org", senha=f.SENHA):
        cliente = self.cliente()
        cliente.cookies["paroquia_navegador"] = dispositivo
        return cliente.post("/api/auth/login/", {"email": email, "password": senha}, format="json")

    @override_settings(MFA_DISPOSITIVO_HORAS=24)
    def test_dispositivo_lembrado_dispensa_codigo(self):
        r = self.confirmar(self.login().data["desafio"], lembrar=True)
        self.assertStatus(r, 200)
        dispositivo = r.cookies["paroquia_navegador"].value
        mail.outbox.clear()
        r = self.login_dispositivo(dispositivo)
        self.assertStatus(r, 200)
        self.assertIn("paroquia_access", r.cookies)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].subject, "Paróquia em Rede: novo acesso à sua conta")

    @override_settings(MFA_DISPOSITIVO_HORAS=24)
    def test_sem_lembrar_nao_emite_dispositivo(self):
        r = self.confirmar(self.login().data["desafio"])
        self.assertNotIn("dispositivo", r.data)

    @override_settings(MFA_DISPOSITIVO_HORAS=24)
    def test_dispositivo_nao_dispensa_senha_nem_vale_para_outra_conta(self):
        dispositivo = self.confirmar(self.login().data["desafio"], lembrar=True).cookies["paroquia_navegador"].value
        self.assertStatus(self.login_dispositivo(dispositivo, senha="errada"), 401)
        r = self.login_dispositivo(dispositivo, email="admin@paroquia.org")
        if r.status_code == 200:
            self.assertTrue(r.data.get("mfa_required"))

    @override_settings(MFA_DISPOSITIVO_HORAS=24)
    def test_troca_de_senha_invalida_dispositivo(self):
        from administrativo.models import Usuario

        dispositivo = self.confirmar(self.login().data["desafio"], lembrar=True).cookies["paroquia_navegador"].value
        usuario = Usuario.objects.get(email="padre@paroquia.org")
        usuario.set_password(f.SENHA)
        usuario.save()
        r = self.login_dispositivo(dispositivo)
        self.assertTrue(r.data.get("mfa_required"))

    @override_settings(MFA_DISPOSITIVO_HORAS=1)
    def test_dispositivo_expira(self):
        from unittest import mock

        dispositivo = self.confirmar(self.login().data["desafio"], lembrar=True).cookies["paroquia_navegador"].value
        from datetime import timedelta

        from django.utils import timezone
        with mock.patch("administrativo.sessoes.timezone.now", return_value=timezone.now() + timedelta(hours=2)):
            r = self.login_dispositivo(dispositivo)
        self.assertTrue(r.data.get("mfa_required"))

    @override_settings(MFA_DISPOSITIVO_HORAS=0)
    def test_dispositivo_desativado_por_configuracao(self):
        r = self.confirmar(self.login().data["desafio"], lembrar=True)
        self.assertNotIn("dispositivo", r.data)
        self.assertEqual(self.login().data["lembrar_horas"], 0)

    def test_reenvio_exige_espera_e_invalida_codigo_anterior(self):
        from unittest import mock

        desafio = self.login().data["desafio"]
        anterior = self.codigo_do_email()
        url = "/api/auth/login/codigo/reenviar/"
        self.assertStatus(self.cliente().post(url, {"desafio": desafio}, format="json"), 429)
        with mock.patch("administrativo.mfa._agora", return_value=__import__("time").time() + 61):
            r = self.cliente().post(url, {"desafio": desafio}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(len(mail.outbox), 2)
        novo = self.codigo_do_email()
        if novo != anterior:
            r = self.cliente().post(
                "/api/auth/login/codigo/", {"desafio": desafio, "codigo": anterior}, format="json"
            )
            self.assertStatus(r, 401, 403)
        self.assertStatus(self.confirmar(desafio), 200)

    def test_reenvio_tem_limite(self):
        import time
        from unittest import mock

        desafio = self.login().data["desafio"]
        url = "/api/auth/login/codigo/reenviar/"
        for i in range(1, 4):
            with mock.patch("administrativo.mfa._agora", return_value=time.time() + 61 * i):
                self.assertStatus(self.cliente().post(url, {"desafio": desafio}, format="json"), 200)
        with mock.patch("administrativo.mfa._agora", return_value=time.time() + 61 * 5):
            r = self.cliente().post(url, {"desafio": desafio}, format="json")
        self.assertStatus(r, 401, 403)
        self.assertEqual(r.data["code"], "mfa_reenvio_limite")

    def test_reenvio_de_desafio_invalido(self):
        r = self.cliente().post("/api/auth/login/codigo/reenviar/", {"desafio": "inexistente"}, format="json")
        self.assertStatus(r, 401, 403)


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
        self.assertStatus(c.get("/api/pessoas/"), 404)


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
        c = self.cliente()
        r = c.post("/api/auth/login/", {"email": "padre@paroquia.org", "password": f.SENHA}, format="json")
        return c, r.cookies["paroquia_refresh"].value

    def test_refresh_rotativo_cancela_o_anterior(self):
        from datetime import timedelta

        from django.utils import timezone

        from administrativo.models import SessaoUsuario
        c, refresh = self.tokens()
        r = c.post("/api/auth/refresh/", {}, format="json")
        self.assertStatus(r, 200)
        self.assertNotEqual(r.cookies["paroquia_refresh"].value, refresh)
        SessaoUsuario.objects.update(renovada_em=timezone.now() - timedelta(seconds=6))
        c.cookies["paroquia_refresh"] = refresh
        self.assertStatus(c.post("/api/auth/refresh/", {}, format="json"), 401)

    def test_sair_cancela_o_refresh_no_servidor(self):
        c, refresh = self.tokens()
        self.assertStatus(c.post("/api/auth/logout/", {}, format="json"), 200)
        c.cookies["paroquia_refresh"] = refresh
        self.assertStatus(c.post("/api/auth/refresh/", {}, format="json"), 401)

    def test_refresh_dura_12_horas(self):
        from django.conf import settings
        self.assertEqual(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds(), 12 * 3600)


@issue("api")
class HealthcheckInternoTest(BaseAPITest):
    def test_health_aceita_host_interno_do_container(self):
        """O healthcheck do Docker chama 127.0.0.1:8000 mesmo com DJANGO_ALLOWED_HOSTS só com o domínio."""
        self.assertStatus(self.cliente().get("/api/health/", HTTP_HOST="127.0.0.1:8000"), 200)
