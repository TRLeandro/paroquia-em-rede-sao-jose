"""Unitários do Magic Link (#S3-BE-01) e do token de ciência (#S4-BE-01).

Checklist S3-BE-01: gerador e validador de token assinado; validade de 5 dias.
Usa o banco só para criar membro/escala (o token pode ser assinado ou guardado no banco).
"""

import base64
import re

from django.test import TestCase
from freezegun import freeze_time

from .. import fabricas as f
from ..base import issue
from ..interfaces import carregar


def _decodificacoes(token):
    """Todas as leituras base64 possíveis dos pedaços do token (para procurar IDs expostos)."""
    saidas = [token]
    for parte in re.split(r"[.:]", token):
        for p in (parte, parte + "=", parte + "=="):
            try:
                saidas.append(base64.urlsafe_b64decode(p).decode("latin-1"))
            except Exception:
                pass
    return " ".join(saidas)


@issue("s3-be-01", "uc6.1", "unit")
@freeze_time("2026-10-12 12:00:00")
class MagicLinkTest(TestCase):
    def setUp(self):
        cor = f.pastoral("Coroinhas")
        cal = f.calendario(status=f.CAL_PUBLICADO)
        self.escala = f.escala(cal, cor)
        self.membro = f.membro("Pedro", cor)
        self.gerar, self.validar = carregar("gerar_token"), carregar("validar_token")

    def test_ida_e_volta(self):
        token = self.gerar(self.membro, self.escala)
        self.assertEqual(tuple(self.validar(token)), (self.membro.pk, self.escala.pk))

    def test_token_e_texto_seguro_para_url(self):
        token = self.gerar(self.membro, self.escala)
        self.assertRegex(token, r"^[A-Za-z0-9_\-:.]+$")
        self.assertGreaterEqual(len(token), 20)

    def test_tokens_diferentes_por_membro(self):
        outro = f.membro("Ana", self.membro.pastoral, telefone="+5563999990020")
        self.assertNotEqual(self.gerar(self.membro, self.escala), self.gerar(outro, self.escala))

    @issue("uc6.4-rnf-1.1")
    def test_mesmo_link_vale_a_janela_toda(self):
        """UC6.4-RNF-1.1: o link continua valendo para o mesmo membro durante os 5 dias."""
        token = self.gerar(self.membro, self.escala)
        with freeze_time("2026-10-15 12:00:00"):
            self.assertEqual(tuple(self.validar(token)), (self.membro.pk, self.escala.pk))

    def test_adulterado(self):
        token = self.gerar(self.membro, self.escala)
        adulterado = token[:-2] + ("AA" if not token.endswith("AA") else "BB")
        with self.assertRaises(carregar("TokenInvalido")):
            self.validar(adulterado)

    def test_lixo(self):
        for lixo in ("", "abc", "x" * 200):
            with self.subTest(lixo=lixo[:10]), self.assertRaises(carregar("TokenInvalido")):
                self.validar(lixo)

    @issue("uc6.1-rnf-1.2")
    def test_expira_depois_de_5_dias(self):
        token = self.gerar(self.membro, self.escala)
        with freeze_time("2026-10-17 11:59:00"):
            self.validar(token)
        with freeze_time("2026-10-17 12:01:00"), self.assertRaises(carregar("TokenExpirado")):
            self.validar(token)

    @issue("uc7.1-rn-14")
    def test_nao_expoe_id_sequencial(self):
        """UC7.1-RN-14: o token não pode expor IDs sequenciais.

        Atenção: um token só ASSINADO com django.core.signing (opção citada na issue) deixa o ID
        legível em base64 e reprova aqui. Use token aleatório guardado no banco, ou criptografe.
        """
        cor = self.membro.pastoral
        m = f.membro("ID alto", cor, telefone="+5563999990099", pk=987654)
        token = self.gerar(m, self.escala)
        self.assertNotIn("987654", _decodificacoes(token))


@issue("s4-be-01", "uc7.2", "unit")
class TokenCienciaTest(TestCase):
    def test_token_de_ciencia_por_escalacao(self):
        cor = f.pastoral("Coroinhas")
        cal = f.calendario(status=f.CAL_PUBLICADO)
        missa = f.missa(cal, f.quando(2026, 11, 1, 7))
        e1 = f.escalacao(missa, f.membro("Ana", cor))
        e2 = f.escalacao(missa, f.membro("Bia", cor, telefone="+5563999990020"))
        gerar = carregar("gerar_token_ciencia")
        self.assertNotEqual(gerar(e1), gerar(e2))
