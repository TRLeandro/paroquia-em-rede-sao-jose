"""Unitários da expansão da grade fixa (#S2-BE-02).

Checklist: "Testes unitários validando quantidade exata de missas geradas para meses com 30, 31 ou 28 dias".
Convenção de dia_semana: 0 = domingo … 6 = sábado (o exemplo da issue usa 6 para a vigília de sábado).
"""

import calendar
from datetime import date, time

from django.test import SimpleTestCase
from django.utils import timezone

from ..base import issue
from ..interfaces import carregar

# Grade do contexto da S2-BE-02: quartas 19h30, sábados 19h, domingos 7h, 9h e 19h.
REGRAS = [
    {"dia_semana": 3, "horario": time(19, 30)},
    {"dia_semana": 6, "horario": time(19, 0)},
    {"dia_semana": 0, "horario": time(7, 0)},
    {"dia_semana": 0, "horario": time(9, 0)},
    {"dia_semana": 0, "horario": time(19, 0)},
]


def esperado(ano, mes):
    """Contagem independente: dias do mês por dia da semana (0 = domingo)."""
    n = calendar.monthrange(ano, mes)[1]
    dias = [(date(ano, mes, d).weekday() + 1) % 7 for d in range(1, n + 1)]
    return sum(dias.count(r["dia_semana"]) for r in REGRAS)


@issue("s2-be-02", "uc4.1", "unit")
class ExpandirGradeTest(SimpleTestCase):
    def gerar(self, ano, mes, regras=REGRAS):
        return carregar("expandir_grade")(ano, mes, regras)

    def test_mes_de_30_dias(self):
        # nov/2026: 4 quartas + 4 sábados + 5 domingos x 3
        self.assertEqual(len(self.gerar(2026, 11)), 23)
        self.assertEqual(esperado(2026, 11), 23)

    def test_mes_de_31_dias(self):
        # dez/2026: 5 quartas + 4 sábados + 4 domingos x 3
        self.assertEqual(len(self.gerar(2026, 12)), 21)

    def test_mes_de_28_dias(self):
        # fev/2027: 4 de cada dia da semana
        self.assertEqual(len(self.gerar(2027, 2)), 20)

    def test_fevereiro_bissexto(self):
        # fev/2028 tem 29 dias (o dia 29 é uma terça: não muda a contagem)
        self.assertEqual(len(self.gerar(2028, 2)), esperado(2028, 2))

    def test_todos_os_meses_de_2026_e_2027(self):
        for ano in (2026, 2027):
            for mes in range(1, 13):
                with self.subTest(mes=f"{mes:02d}/{ano}"):
                    self.assertEqual(len(self.gerar(ano, mes)), esperado(ano, mes))

    def test_datas_dentro_do_mes_no_dia_e_hora_certos(self):
        missas = self.gerar(2026, 11)
        for dt in missas:
            local = timezone.localtime(dt) if timezone.is_aware(dt) else dt
            self.assertEqual((local.year, local.month), (2026, 11))
            regra = {"dia_semana": (local.weekday() + 1) % 7, "horario": time(local.hour, local.minute)}
            self.assertIn(regra, REGRAS, f"{local} não corresponde a nenhuma regra da grade")

    def test_ordem_cronologica_e_sem_repeticao(self):
        missas = self.gerar(2026, 11)
        self.assertEqual(missas, sorted(missas))
        self.assertEqual(len(missas), len(set(missas)))

    def test_primeiro_domingo_de_novembro(self):
        local = [timezone.localtime(d) if timezone.is_aware(d) else d for d in self.gerar(2026, 11)]
        self.assertEqual([(d.day, d.hour) for d in local[:3]], [(1, 7), (1, 9), (1, 19)])

    def test_horario_local_com_fuso(self):
        """As missas são no horário de Palmas/SP: 7h local = 10h UTC (não '07:00Z' como no exemplo da issue)."""
        dt = self.gerar(2026, 11)[0]
        self.assertTrue(timezone.is_aware(dt), "datetime sem fuso: risco de deslocar o horário da missa")
        self.assertEqual(timezone.localtime(dt).hour, 7)

    def test_grade_vazia(self):
        self.assertEqual(self.gerar(2026, 11, []), [])
