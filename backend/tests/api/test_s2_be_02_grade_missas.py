"""#S2-BE-02 — Geração Automática de Missas a partir da Grade Fixa Litúrgica.

Contrato:
  GET  /api/configuracoes-tipo-missa/  -> [{id, dia_semana, horario, titulo_padrao, vagas_coroinhas, vagas_acolitos, is_solene}]
  POST /api/calendarios/{id}/gerar-missas/  (Pároco ou Admin) -> 201 {mensagem, total_missas}
  GET  /api/missas/?calendario_id=3&data_inicio=2026-11-01&data_fim=2026-11-30
       -> {count, results[{id, data_hora, titulo, is_solene, vagas{coroinhas, acolitos}, total_escalados}]}
Critérios de aceite:
  - Execução idempotente (não duplica missas se o endpoint for chamado mais de uma vez).
  - Cada missa gerada herda as parametrizações de quantidade de servidores por pastoral.
A contagem exata por mês (28/30/31 dias) está em tests/unit/test_grade.py.
"""

from datetime import time

from .. import fabricas as f
from ..base import BaseAPITest, issue, itens

# Grade do contexto da issue: quartas 19h30, sábados 19h, domingos 7h, 9h e 19h.  (0 = domingo)
GRADE = [(3, time(19, 30), "Missa Semanal"), (6, time(19, 0), "Missa Dominical (Véspera)"),
         (0, time(7, 0), "Missa Dominical"), (0, time(9, 0), "Missa Dominical"), (0, time(19, 0), "Missa Dominical")]
TOTAL_NOV_2026 = 4 + 4 + 5 * 3  # 4 quartas, 4 sábados, 5 domingos x 3


class ComGrade(BaseAPITest):
    def setUp(self):
        super().setUp()
        for dia, hora, titulo in GRADE:
            f.config_grade(dia, hora, titulo, vagas_coroinhas=4, vagas_acolitos=2)
        self.cal = f.calendario(2026, 11, status=f.CAL_PUBLICADO)
        self.url = f"/api/calendarios/{self.cal.pk}/gerar-missas/"


@issue("s2-be-02", "uc4.1", "api")
class ConfiguracaoGradeTest(ComGrade):
    def test_lista_a_grade(self):
        r = self.cliente(self.coord).get("/api/configuracoes-tipo-missa/")
        self.assertStatus(r, 200)
        dados = itens(r)
        self.assertEqual(len(dados), len(GRADE))
        self.assertCampos(dados[0], "id", "dia_semana", "horario", "titulo_padrao",
                          "vagas_coroinhas", "vagas_acolitos", "is_solene")


@issue("s2-be-02", "uc4.1", "api")
class GerarMissasTest(ComGrade):
    def test_gera_todas_as_missas_do_mes(self):
        r = self.cliente(self.padre).post(self.url)
        self.assertStatus(r, 201)
        self.assertCampos(r.data, "mensagem", "total_missas")
        self.assertEqual(r.data["total_missas"], TOTAL_NOV_2026)
        self.assertEqual(f.M("Missa").objects.filter(calendario=self.cal).count(), TOTAL_NOV_2026)

    def test_idempotente(self):
        """Critério: não duplica missas se o endpoint for chamado mais de uma vez."""
        c = self.cliente(self.padre)
        c.post(self.url)
        r = c.post(self.url)
        self.assertStatus(r, 200, 201)
        self.assertEqual(f.M("Missa").objects.filter(calendario=self.cal).count(), TOTAL_NOV_2026)

    def test_missa_herda_vagas_da_grade(self):
        """Critério: cada missa herda a quantidade de servidores por pastoral."""
        f.M("ConfiguracaoTipoMissa").objects.filter(dia_semana=3).update(vagas_coroinhas=2, vagas_acolitos=1)
        self.cliente(self.padre).post(self.url)
        quartas = [m for m in f.M("Missa").objects.filter(calendario=self.cal) if m.titulo == "Missa Semanal"]
        self.assertEqual(len(quartas), 4)
        self.assertTrue(all((m.vagas_coroinhas, m.vagas_acolitos) == (2, 1) for m in quartas))
        domingos = f.M("Missa").objects.filter(calendario=self.cal, titulo="Missa Dominical")
        self.assertTrue(all((m.vagas_coroinhas, m.vagas_acolitos) == (4, 2) for m in domingos))

    def test_admin_gera(self):
        self.assertStatus(self.cliente(self.admin).post(self.url), 201)

    def test_coordenador_nao_gera(self):
        """Contrato: gerar-missas é '(Pároco ou Admin)'."""
        self.assertProibido(self.cliente(self.coord).post(self.url))

    @issue("uc4.1-rn-25")
    def test_nao_gera_com_calendario_em_rascunho(self):
        """UC4.1-RN-25: só gera depois da aprovação do calendário pelo Pároco."""
        rascunho = f.calendario(2026, 12, status=f.CAL_RASCUNHO)
        r = self.cliente(self.padre).post(f"/api/calendarios/{rascunho.pk}/gerar-missas/")
        self.assertStatus(r, 400, 409)


@issue("s2-be-02", "uc4.4", "api")
class ListarMissasTest(ComGrade):
    def setUp(self):
        super().setUp()
        self.cliente(self.padre).post(self.url)

    def test_filtro_por_calendario_e_periodo(self):
        r = self.cliente(self.coord).get("/api/missas/", {
            "calendario_id": self.cal.pk, "data_inicio": "2026-11-01", "data_fim": "2026-11-07"})
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "count", "results")
        self.assertEqual(r.data["count"], 3 + 1 + 1)  # dom 1º (3), qua 4, sáb 7

    def test_campos_do_contrato(self):
        r = self.cliente(self.coord).get("/api/missas/", {"calendario_id": self.cal.pk})
        item = r.data["results"][0]
        self.assertCampos(item, "id", "data_hora", "titulo", "is_solene", "vagas", "total_escalados")
        self.assertEqual(item["vagas"], {"coroinhas": 4, "acolitos": 2})
        self.assertEqual(item["total_escalados"], 0)

    def test_ordem_cronologica(self):
        datas = [m["data_hora"] for m in itens(self.cliente(self.coord).get("/api/missas/", {"calendario_id": self.cal.pk}))]
        self.assertEqual(datas, sorted(datas))
