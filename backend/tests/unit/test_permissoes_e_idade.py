"""Unitários de permissão (#S1-BE-02) e de idade/maioridade (#S1-BE-03, #S1-BE-04).

Sem banco e sem HTTP: usuários e requisições são objetos simples.
"""

from datetime import date
from types import SimpleNamespace

from django.test import SimpleTestCase

from ..base import issue
from ..fabricas import ADMIN, COORDENADOR, PADRE
from ..interfaces import carregar
from administrativo.permissions import (
    IsAdminOrCoordenadorOfPastoral,
    IsCoordenadorOrPadreOfPastoral,
    IsPadre,
)


def usuario(perfil=None, pastoral_id=None, autenticado=True):
    return SimpleNamespace(
        is_authenticated=autenticado, is_active=True, is_anonymous=not autenticado,
        perfis=[perfil] if perfil else [], pastoral_id=pastoral_id, pastoral=SimpleNamespace(pk=pastoral_id, id=pastoral_id),
        is_superuser=False,
    )


def req(user):
    return SimpleNamespace(user=user, method="POST")


@issue("s1-be-02", "unit")
class IsPadreOrAdminTest(SimpleTestCase):
    def permite(self, user):
        return bool(carregar("IsPadreOrAdmin")().has_permission(req(user), view=None))

    def test_padre_e_admin_passam(self):
        self.assertTrue(self.permite(usuario(PADRE)))
        self.assertTrue(self.permite(usuario(ADMIN)))

    def test_coordenador_nao_passa(self):
        self.assertFalse(self.permite(usuario(COORDENADOR, pastoral_id=1)))

    def test_anonimo_nao_passa(self):
        self.assertFalse(self.permite(usuario(autenticado=False)))


@issue("s1-be-02", "uc1.3-rn-04", "unit")
class IsCoordenadorOfPastoralTest(SimpleTestCase):
    def permite(self, user, pastoral_id_do_objeto):
        obj = SimpleNamespace(pastoral_id=pastoral_id_do_objeto,
                              pastoral=SimpleNamespace(pk=pastoral_id_do_objeto, id=pastoral_id_do_objeto))
        return bool(carregar("IsCoordenadorOfPastoral")().has_object_permission(req(user), None, obj))

    def test_coordenador_da_mesma_pastoral(self):
        self.assertTrue(self.permite(usuario(COORDENADOR, pastoral_id=1), 1))

    def test_coordenador_de_outra_pastoral(self):
        self.assertFalse(self.permite(usuario(COORDENADOR, pastoral_id=2), 1))

    def test_anonimo(self):
        self.assertFalse(self.permite(usuario(autenticado=False), 1))


@issue("s1-be-03", "unit")
class PermissoesMembrosTest(SimpleTestCase):
    def test_admin_ou_coordenador_permite_acesso_a_membros(self):
        permissao = IsAdminOrCoordenadorOfPastoral()
        self.assertTrue(permissao.has_permission(req(usuario(ADMIN)), None))
        self.assertTrue(permissao.has_permission(req(usuario(COORDENADOR, pastoral_id=1)), None))

    def test_coordenador_fica_limitado_a_propria_pastoral(self):
        permissao = IsAdminOrCoordenadorOfPastoral()
        coordenador = usuario(COORDENADOR, pastoral_id=1)
        self.assertTrue(permissao.has_object_permission(req(coordenador), None, SimpleNamespace(pastoral_id=1)))
        self.assertFalse(permissao.has_object_permission(req(coordenador), None, SimpleNamespace(pastoral_id=2)))

    def test_homologacao_e_exclusiva_do_paroco(self):
        permissao = IsPadre()
        self.assertTrue(permissao.has_permission(req(usuario(PADRE)), None))
        self.assertFalse(permissao.has_permission(req(usuario(ADMIN)), None))
        self.assertFalse(permissao.has_permission(req(usuario(COORDENADOR, pastoral_id=1)), None))

    def test_desativacao_por_paroco_ou_coordenador_da_pastoral(self):
        permissao = IsCoordenadorOrPadreOfPastoral()
        membro = SimpleNamespace(pastoral_id=1)
        self.assertTrue(permissao.has_object_permission(req(usuario(PADRE)), None, membro))
        self.assertTrue(permissao.has_object_permission(
            req(usuario(COORDENADOR, pastoral_id=1)), None, membro
        ))
        self.assertFalse(permissao.has_object_permission(
            req(usuario(COORDENADOR, pastoral_id=2)), None, membro
        ))
        self.assertFalse(permissao.has_permission(req(usuario(ADMIN)), None))


@issue("s1-be-03", "s1-be-04", "uc1.4-rn-07", "unit")
class IdadeTest(SimpleTestCase):
    def idade(self, nascimento, hoje):
        return carregar("calcular_idade")(nascimento, hoje)

    def test_aniversario_ja_passou(self):
        self.assertEqual(self.idade(date(2012, 5, 15), date(2026, 10, 3)), 14)

    def test_aniversario_ainda_nao_chegou(self):
        self.assertEqual(self.idade(date(2008, 12, 1), date(2026, 10, 3)), 17)

    def test_faz_18_hoje(self):
        """Menor de 18 exige responsável: no dia do aniversário de 18 já é maior."""
        self.assertEqual(self.idade(date(2008, 10, 3), date(2026, 10, 3)), 18)

    def test_vespera_dos_18(self):
        self.assertEqual(self.idade(date(2008, 10, 4), date(2026, 10, 3)), 17)

    def test_nascido_em_29_de_fevereiro(self):
        self.assertEqual(self.idade(date(2008, 2, 29), date(2026, 2, 28)), 17)
        self.assertEqual(self.idade(date(2008, 2, 29), date(2026, 3, 1)), 18)
