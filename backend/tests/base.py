"""Base dos testes: usuários de cada perfil, cliente HTTP, helpers e WhatsApp falso."""

from contextlib import contextmanager
from unittest import mock

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from . import fabricas as f
from .interfaces import PATCH_GET_CLIENTE


def itens(resposta):
    """Lista de itens de uma resposta paginada ({"results": [...]}) ou lista pura."""
    dados = resposta.data if hasattr(resposta, "data") else resposta.json()
    return dados["results"] if isinstance(dados, dict) and "results" in dados else dados


@override_settings(
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
)
class BaseAPITest(TestCase):
    """Cria 2 pastorais e um usuário por perfil.

    - ``self.cor`` (Coroinhas) e ``self.aco`` (Acólitos)
    - ``self.padre``, ``self.admin``, ``self.coord`` (Coroinhas), ``self.coord_aco`` (Acólitos)
    """

    def setUp(self):
        self.cor = f.pastoral("Coroinhas")
        self.aco = f.pastoral("Acólitos")
        self.admin = f.usuario("admin@paroquia.org", f.ADMIN)
        self.padre = f.usuario("padre@paroquia.org", f.PADRE, nome="Pe. Geraldo")
        self.coord = f.usuario("coord@paroquia.org", f.COORDENADOR, pastoral=self.cor)
        self.coord_aco = f.usuario("coordaco@paroquia.org", f.COORDENADOR, pastoral=self.aco)

    # ---------------------------------------------------------------- clientes
    def cliente(self, usuario=None):
        c = APIClient()
        if usuario is not None:
            c.force_authenticate(usuario)
        return c

    # ---------------------------------------------------------------- asserts
    def assertStatus(self, resposta, *esperados):
        """Confere o status. Aceita mais de um quando a issue não fixa o código."""
        corpo = getattr(resposta, "data", None) or resposta.content[:400]
        self.assertIn(resposta.status_code, esperados, f"status {resposta.status_code}; corpo: {corpo}")

    def assertNaoAutenticado(self, resposta):
        self.assertStatus(resposta, 401)

    def assertProibido(self, resposta):
        self.assertStatus(resposta, 403)

    def assertCampos(self, dados, *campos):
        faltando = [c for c in campos if c not in dados]
        self.assertFalse(faltando, f"campos do contrato ausentes: {faltando}; recebido: {list(dados)}")


class WhatsAppFalso:
    """Cliente de WhatsApp que só guarda as mensagens (substitui o real nos testes)."""

    def __init__(self):
        self.enviadas = []

    def enviar(self, telefone, texto, *args, **kwargs):
        self.enviadas.append({"telefone": telefone, "texto": texto})
        return True

    def telefones(self):
        return [m["telefone"] for m in self.enviadas]


@contextmanager
def whatsapp_falso():
    """Troca ``get_cliente()`` por um ``WhatsAppFalso`` durante o bloco."""
    falso = WhatsAppFalso()
    with mock.patch(PATCH_GET_CLIENTE, return_value=falso):
        yield falso


class ComWhatsAppFalso:
    """Mixin: todo teste da classe roda com ``self.whats`` (WhatsAppFalso)."""

    def setUp(self):
        super().setUp()
        cm = whatsapp_falso()
        try:
            self.whats = cm.__enter__()
        except (ImportError, AttributeError, ModuleNotFoundError):
            from .interfaces import NaoImplementado
            raise NaoImplementado(f"Ainda não implementado: {PATCH_GET_CLIENTE} (S4-BE-01)")
        self.addCleanup(cm.__exit__, None, None, None)


def issue(*ids):
    """Etiqueta o teste/classe com a issue e as regras (``--tag=s3-be-03``, ``--tag=uc5.2-rn-11``)."""
    from django.test import tag

    return tag(*[i.lower() for i in ids])


def conflito(motivo):
    """Teste de regra em conflito entre issue / caso de uso / PRD: fica pulado até a equipe decidir."""
    from unittest import skip

    return skip(f"CONFLITO — {motivo}")


def lacuna(motivo):
    """Comportamento exigido, mas sem contrato definido na issue: pulado até o contrato existir."""
    from unittest import skip

    return skip(f"LACUNA — {motivo}")
