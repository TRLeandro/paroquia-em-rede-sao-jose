"""Formato do código de acesso, sem envio externo."""
from types import SimpleNamespace

from django.core import mail
from django.test import SimpleTestCase, override_settings

from administrativo.mfa import _enviar_codigo
from tests.base import issue


@issue("s1-be-02")
@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class EmailCodigoTest(SimpleTestCase):
    def test_codigo_isolado_preserva_zeros_e_nao_aparece_no_assunto(self):
        usuario = SimpleNamespace(email="pessoa@example.test", pessoa=SimpleNamespace(nome_completo="Pessoa Fictícia"))
        _enviar_codigo(usuario, "001234")
        mensagem = mail.outbox[-1]
        self.assertEqual(mensagem.to, ["pessoa@example.test"])
        self.assertEqual(mensagem.body.splitlines()[2], "001234")
        self.assertEqual(mensagem.body.count("001234"), 1)
        self.assertNotIn("001234", mensagem.subject)
        self.assertIn("10 minutos", mensagem.body)
