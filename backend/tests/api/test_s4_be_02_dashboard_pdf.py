"""Painel operacional do MVP e PDF; RF8/assiduidade fora do escopo."""
from io import BytesIO

from pypdf import PdfReader

from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s4-be-02")
class DashboardPdfTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.m1 = f.missa(self.cal, f.quando(2026, 11, 1), vagas_coroinhas=1, vagas_acolitos=0)
        self.m2 = f.missa(self.cal, f.quando(2026, 11, 8), vagas_coroinhas=1, vagas_acolitos=0)
        self.m = f.membro("Ana", self.cor)
        self.outro = f.membro("Acólito Exclusivo", self.aco)
        f.membro("Inativo", self.cor, ativo=False)
        f.membro("Pendente", self.cor, status=f.PENDENTE)
        f.escalacao(self.m1, self.m)
        f.disponibilidade(self.m, self.m1)
        f.disponibilidade(self.m, self.m2)
        self.c = self.cliente(self.coord)

    def test_metricas_exatas(self):
        r = self.c.get("/api/dashboard/", {"ano": 2026, "mes": 11})
        self.assertStatus(r, 200)
        self.assertEqual(r.data, {"membros_por_pastoral": [{"pastoral_id": self.cor.pk, "pastoral_nome": "Coroinhas", "total": 1}],
                                  "status_calendario": "HOMOLOGADO", "status_escala": "RASCUNHO",
                                  "disponibilidades_respondidas": 1, "total_convocados": 1, "missas_com_vagas_abertas": 1})

    def test_coordenador_nao_ve_outra(self):
        for rota in ("/api/dashboard/", f"/api/escalas-mes/{self.cal.pk}/pdf/"):
            self.assertStatus(self.c.get(rota, {"pastoral": self.aco.pk}), 403)

    def test_padre_global(self):
        r = self.cliente(self.padre).get("/api/dashboard/", {"ano": 2026, "mes": 11})
        self.assertEqual(len(r.data["membros_por_pastoral"]), 2)

    def test_mes_inexistente(self):
        r = self.c.get("/api/dashboard/", {"ano": 2027, "mes": 1})
        self.assertIsNone(r.data["status_escala"])
        self.assertEqual(r.data["missas_com_vagas_abertas"], 0)

    def test_sem_dados_pessoais(self):
        texto = str(self.c.get("/api/dashboard/", {"ano": 2026, "mes": 11}).data)
        self.assertNotIn(self.m.telefone, texto)
        self.assertNotIn("Ana", texto)

    def test_pdf_a4_legivel_e_escopado(self):
        f.escalacao(self.m1, self.outro)
        r = self.c.get(f"/api/escalas-mes/{self.cal.pk}/pdf/")
        self.assertStatus(r, 200)
        self.assertEqual(r["Content-Type"], "application/pdf")
        paginas = PdfReader(BytesIO(r.content)).pages
        self.assertGreater(len(paginas), 0)
        texto = " ".join(p.extract_text() for p in paginas)
        self.assertIn("ANA", texto)  # PDF no formato da escala impressa: nomes em maiúsculas
        self.assertNotIn("ACÓLITO EXCLUSIVO", texto.upper())
        for p in paginas:
            self.assertAlmostEqual(float(p.mediabox.width), 595.28, delta=1.5)
            self.assertAlmostEqual(float(p.mediabox.height), 841.89, delta=1.5)

    def test_sem_login(self):
        self.assertStatus(self.cliente().get("/api/dashboard/"), 401)
        self.assertStatus(self.cliente().get(f"/api/escalas-mes/{self.cal.pk}/pdf/"), 401)

    def test_relatorios_fora_mvp(self):
        self.assertStatus(self.cliente(self.padre).get("/api/relatorios/dashboard/"), 404)

    def test_pdf_nao_lista_missas_exclusivas_de_outra_pastoral(self):
        exclusiva = f.missa(self.cal, f.quando(2026, 11, 15), "Celebracao Exclusiva Outra Pastoral")
        exclusiva.vagas.filter(pastoral=self.cor).delete()
        r = self.c.get(f"/api/escalas-mes/{self.cal.pk}/pdf/")
        texto = " ".join(p.extract_text() for p in PdfReader(BytesIO(r.content)).pages)
        self.assertNotIn("Celebracao Exclusiva Outra Pastoral", texto)
