"""Autorização granular e cálculo de idade, sem conexão ao banco."""

from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock

from django.test import SimpleTestCase

from administrativo.permissions import PermissaoDaAcao
from administrativo.services.acessos import pode

from ..base import issue
from ..interfaces import carregar


@issue("acessos", "unit")
class PermissoesTest(SimpleTestCase):
    def usuario(self, ids=None, todas=False, raiz=False, autenticado=True):
        grant = SimpleNamespace(todas_pastorais=todas, pastorais=MagicMock())
        grant.pastorais.values_list.return_value = ids or []
        manager = MagicMock()
        manager.filter.return_value.first.return_value = grant
        return SimpleNamespace(
            is_authenticated=autenticado, is_active=True, raiz=raiz,
            concessoes=manager, coordenacoes=SimpleNamespace(all=lambda: []),
        )

    def test_mesma_acao_tem_alcance_explicito(self):
        u = self.usuario([1])
        self.assertTrue(pode(u, "membros.editar", 1))
        self.assertFalse(pode(u, "membros.editar", 2))

    def test_negado_por_ausencia_de_concessao(self):
        u = self.usuario()
        u.concessoes.filter.return_value.first.return_value = None
        self.assertFalse(pode(u, "membros.consultar"))

    def test_anonimo_e_negado(self):
        self.assertFalse(pode(self.usuario([1], autenticado=False), "membros.consultar", 1))

    def test_raiz_dispensa_concessao(self):
        u = self.usuario(raiz=True)
        self.assertTrue(pode(u, "membros.editar", 99))
        u.concessoes.filter.assert_not_called()

    def test_todas_e_global(self):
        self.assertTrue(pode(self.usuario(todas=True), "membros.consultar", 99))
        self.assertTrue(pode(self.usuario(), "escalas.publicar", 99))

    def test_acao_desconhecida_e_negada(self):
        self.assertFalse(pode(self.usuario(todas=True), "nao.existe"))

    def test_view_nao_mapeada_nao_abre_por_autenticacao(self):
        u = self.usuario(raiz=True)
        self.assertFalse(PermissaoDaAcao().has_permission(SimpleNamespace(user=u, method="GET"), SimpleNamespace()))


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

    def test_sem_data_nascimento_retorna_none(self):
        self.assertIsNone(self.idade(None, date(2026, 10, 3)))
