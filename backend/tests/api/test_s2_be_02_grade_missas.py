"""S2-BE-02: horários, parametrização por pastoral e geração idempotente."""
from datetime import date, time

from django.db import connection
from django.test.utils import CaptureQueriesContext

from administrativo.models import CelebracaoLiturgica, Comunidade, ConfiguracaoTipoMissa, HorarioSemanal, Missa, VagasPastoral
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s2-be-02")
class GradeTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario()
        self.url = f"/api/escalas-mes/{self.cal.pk}/gerar-missas/"
        self.c = self.cliente(self.padre)

    def test_cinco_domingos_e_copia_dados(self):
        f.config_grade(0, time(8), "Dominical", 4, 2, True)
        r = self.c.post(self.url)
        self.assertEqual(r.data, {"criadas": 5, "mantidas": []})
        for m in Missa.objects.all():
            self.assertEqual((m.nome, m.tipo_missa), ("Dominical", "SOLENE"))
            self.assertEqual(list(m.vagas.order_by("pastoral__nome").values_list("vagas", flat=True)), [2, 4])

    def test_idempotencia(self):
        f.config_grade(0, time(8))
        self.c.post(self.url)
        r = self.c.post(self.url)
        self.assertEqual(r.data["criadas"], 0)
        self.assertEqual(r.data["mantidas"], ["Dom 08:00"] * 5)
        self.assertEqual(Missa.objects.count(), 5)

    def test_preserva_missa_manual(self):
        manual = f.missa(self.cal, f.quando(2026, 11, 1, 8), "Manual")
        f.config_grade(0, time(8))
        self.assertEqual(self.c.post(self.url).data["criadas"], 4)
        manual.refresh_from_db()
        self.assertEqual(manual.nome, "Manual")

    def test_grade_vazia(self):
        self.assertEqual(self.c.post(self.url).data, {"criadas": 0, "mantidas": []})

    def test_nao_gera_homologado(self):
        self.cal.status_calendario = "HOMOLOGADO"
        self.cal.save()
        self.assertStatus(self.c.post(self.url), 409)

    def test_coordenador_nao_gera(self):
        self.assertStatus(self.cliente(self.coord).post(self.url), 403)

    def test_horario_crud_e_hora_contratada(self):
        dados = {"dia_semana": 0, "hora": "08:00", "nome": "Dominical", "cor_liturgica": "VERDE", "tipo_missa": "DOMINICAL",
                 "vagas": [{"pastoral_id": self.cor.pk, "vagas": 4}]}
        r = self.c.post("/api/horarios-semanais/", dados, format="json")
        self.assertStatus(r, 201)
        self.assertEqual(r.data["hora"], "08:00")
        url = f"/api/horarios-semanais/{r.data['id']}/"
        self.assertStatus(self.c.patch(url, {"hora": "09:30"}), 200)
        self.assertEqual(self.c.get("/api/horarios-semanais/").data[0]["hora"], "09:30")
        self.assertStatus(self.c.delete(url), 204)

    def test_horario_validacoes(self):
        for dados in ({"dia_semana": 7, "hora": "08:00"}, {"dia_semana": 0, "hora": "25:00"}):
            self.assertStatus(self.c.post("/api/horarios-semanais/", dados), 400)

    def test_coordenador_nao_acessa_horarios(self):
        h = f.config_grade(0, time(8))
        c = self.cliente(self.coord)
        self.assertStatus(c.get("/api/horarios-semanais/"), 403)
        self.assertStatus(c.post("/api/horarios-semanais/", {}), 403)
        self.assertStatus(c.patch(f"/api/horarios-semanais/{h.pk}/", {}), 403)
        self.assertStatus(c.delete(f"/api/horarios-semanais/{h.pk}/"), 403)

    def test_padrao_configurado_e_lista_vazia_explicita(self):
        ConfiguracaoTipoMissa.objects.create(pastoral=self.cor, tipo_missa="COMUM", quantidade_membros_sugerida=3)
        r = self.c.post("/api/horarios-semanais/", {"dia_semana": 2, "hora": "19:00"})
        self.assertEqual(r.data["vagas"][0]["vagas"], 3)
        r = self.c.post("/api/horarios-semanais/", {"dia_semana": 3, "hora": "19:00", "vagas": []}, format="json")
        self.assertEqual(r.data["vagas"], [])
        self.assertEqual(HorarioSemanal.objects.count(), 2)

    def test_geracao_em_lote_mantem_numero_constante_de_queries(self):
        cal = f.calendario(2026, 12)
        url = f"/api/escalas-mes/{cal.pk}/gerar-missas/"
        psj = Comunidade.objects.create(nome="Paróquia São José", sigla="PSJ", ativa=True)
        nsr = Comunidade.objects.create(nome="Nossa Senhora do Rosário", sigla="NSR", ativa=True)
        inativa = Comunidade.objects.create(nome="Capela Desativada", sigla="DES", ativa=False)

        CelebracaoLiturgica.objects.create(
            data=date(2026, 12, 25),
            nome="Natal do Senhor",
            cor_liturgica="BRANCO",
            grau="S",
            tipo_missa="SOLENE",
            padrao=True,
        )
        grade = [
            (0, time(7, 30), "Missa Dominical", "DOMINICAL", psj),
            (0, time(10, 0), "Missa Dominical", "DOMINICAL", psj),
            (0, time(17, 0), "Missa Dominical", "DOMINICAL", nsr),
            (0, time(19, 30), "Missa Dominical", "DOMINICAL", psj),
            (2, time(19, 30), "Missa Semanal", "COMUM", psj),
            (3, time(19, 30), "Missa Semanal", "COMUM", psj),
            (4, time(19, 30), "Missa Semanal", "COMUM", psj),
            (5, time(19, 30), "Missa Semanal", "COMUM", psj),
            (6, time(18, 0), "Missa Semanal", "COMUM", nsr),
        ]
        for dia, hora, nome, tipo, com in grade:
            h = HorarioSemanal.objects.create(dia_semana=dia, hora=hora, nome=nome, tipo_missa=tipo, comunidade=com)
            h.vagas.create(pastoral=self.cor, vagas=4)
            h.vagas.create(pastoral=self.aco, vagas=2)

        # Horário duplicado dentro da própria grade (mesmo dia, hora e comunidade) e horário em comunidade inativa.
        dup = HorarioSemanal.objects.create(
            dia_semana=0, hora=time(7, 30), nome="Missa Dominical", tipo_missa="DOMINICAL", comunidade=psj
        )
        dup.vagas.create(pastoral=self.cor, vagas=4)
        dup.vagas.create(pastoral=self.aco, vagas=2)
        ignorado = HorarioSemanal.objects.create(
            dia_semana=0, hora=time(9, 0), nome="Ignorada", tipo_missa="COMUM", comunidade=inativa
        )
        ignorado.vagas.create(pastoral=self.cor, vagas=2)

        # Dez/2026: 4 dom, 5 ter, 5 qua, 5 qui, 4 sex, 4 sáb => 4*4 + 5 + 5 + 5 + 4 + 4 = 39 únicas.
        with CaptureQueriesContext(connection) as ctx_primeira:
            r1 = self.c.post(url)
        self.assertStatus(r1, 200)
        self.assertEqual(r1.data["criadas"], 39)
        self.assertEqual(r1.data["mantidas"], ["Dom 07:30 PSJ"] * 4)
        self.assertEqual(Missa.objects.filter(escala_mes=cal).count(), 39)
        self.assertEqual(VagasPastoral.objects.filter(missa__escala_mes=cal).count(), 39 * 2)
        natal = Missa.objects.get(escala_mes=cal, data=f.quando(2026, 12, 25, 19, 30), comunidade=psj)
        self.assertEqual((natal.nome, natal.tipo_missa, natal.cor_liturgica), ("Natal do Senhor", "SOLENE", "BRANCO"))
        self.assertLessEqual(len(ctx_primeira), 15, f"queries na primeira geração: {len(ctx_primeira)}")

        with CaptureQueriesContext(connection) as ctx_segunda:
            r2 = self.c.post(url)
        self.assertStatus(r2, 200)
        self.assertEqual(r2.data["criadas"], 0)
        self.assertEqual(len(r2.data["mantidas"]), 43)
        self.assertLessEqual(len(ctx_segunda), 15, f"queries na segunda geração: {len(ctx_segunda)}")
