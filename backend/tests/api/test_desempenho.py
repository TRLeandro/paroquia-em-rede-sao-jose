"""Desempenho: painel e escala com número fixo de consultas, qualquer que seja o tamanho do mês."""
from django.db import connection
from django.test.utils import CaptureQueriesContext

from tests import fabricas as f
from tests.base import BaseAPITest, issue

LIMITE_PAINEL = 15
LIMITE_ESCALA = 10


@issue("mvp-backend", "api")
class DesempenhoTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(2026, 11)
        membros = [f.membro(f"M{i}", self.cor if i % 2 else self.aco) for i in range(40)]
        for d in range(1, 31):
            for h in (7, 19):
                f.escalacao(f.missa(self.cal, f.quando(2026, 11, d, h)), membros[(d * h) % 40])

    def consultas(self, url):
        with CaptureQueriesContext(connection) as q:
            self.assertStatus(self.cliente(self.admin).get(url), 200)
        return len(q)

    def test_painel_nao_cresce_com_as_missas(self):
        self.assertLessEqual(self.consultas("/api/dashboard/?ano=2026&mes=11"), LIMITE_PAINEL)

    def test_escala_nao_cresce_com_as_missas(self):
        self.assertLessEqual(self.consultas(f"/api/escalas-mes/{self.cal.pk}/escala/"), LIMITE_ESCALA)
