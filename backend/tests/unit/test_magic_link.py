"""Token assinado com contexto e finalidade conforme o contrato MVP."""
from datetime import timedelta

from django.core import signing
from django.test import TestCase
from django.utils import timezone
from freezegun import freeze_time

from administrativo.services.magic_link import (
    TokenExpirado,
    TokenInvalido,
    gerar_token,
    gerar_token_ciencia,
    ler_token,
    validar_token,
)
from tests import fabricas as f
from tests.base import issue


@issue("s3-be-01")
class TokenTest(TestCase):
    def setUp(self):
        self.cor = f.pastoral("Coroinhas")
        self.m = f.membro("Ana", self.cor)
        self.cal = f.calendario()
        self.cal.status_escala = "EM_COLETA"
        self.cal.inicio_coleta = timezone.now()
        self.cal.fim_coleta = timezone.now() + timedelta(days=8)
        self.cal.save()

    def test_ida_volta(self):
        self.assertEqual(validar_token(gerar_token(self.m, self.cal)), (self.m.pk, self.cal.pk))

    def test_url_segura_e_assinada(self):
        token = gerar_token(self.m, self.cal)
        self.assertRegex(token, r"^[A-Za-z0-9_\-:.]+$")
        dados = signing.loads(token, salt="mvp.disponibilidade")
        self.assertEqual(dados["finalidade"], "disponibilidade")
        self.assertEqual(dados["escala_mes"], self.cal.pk)

    def test_adulteracao_e_lixo(self):
        token = gerar_token(self.m, self.cal)
        for invalido in ("", "abc", token + "x"):
            with self.assertRaises(TokenInvalido):
                validar_token(invalido)

    def test_diferente_por_membro(self):
        outro = f.membro("Bia", self.cor)
        self.assertNotEqual(gerar_token(self.m, self.cal), gerar_token(outro, self.cal))

    def test_expira_no_prazo_do_mes(self):
        token = gerar_token(self.m, self.cal)
        with freeze_time(self.cal.fim_coleta - timedelta(seconds=1)):
            validar_token(token)
        with freeze_time(self.cal.fim_coleta), self.assertRaises(TokenExpirado):
            validar_token(token)

    def test_troca_inicio_revoga_token(self):
        token = gerar_token(self.m, self.cal)
        self.cal.inicio_coleta += timedelta(seconds=1)
        self.cal.save()
        with self.assertRaises(TokenInvalido):
            validar_token(token)

    def test_ciencia_contexto_e_finalidade(self):
        e = f.escalacao(f.missa(self.cal, f.quando(2026, 11, 1)), self.m)
        token = gerar_token_ciencia(e)
        self.assertEqual(ler_token(token, "ciencia")["escalacao"], e.pk)
        with self.assertRaises(TokenInvalido):
            validar_token(token)
